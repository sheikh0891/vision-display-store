"""Test de bout en bout : notification de validation de boutique.

Parcours réel (site + API Cloudflare, aucune donnée simulée) :
  1. un vendeur de test crée un compte et demande la publication d'une boutique ;
  2. tant que la boutique est en attente, aucune notification n'apparaît ;
  3. un administrateur valide la boutique (action manuelle, dans Administration) ;
  4. le vendeur voit la notification, son lien ouvre la page de SA boutique,
     et la notification ne réapparaît plus ensuite.

Utilisation :  python3 e2e/store-approval-notice.py
Variables :
  E2E_BASE_URL      site testé (défaut http://localhost:8080)
  E2E_API_URL       API publique (défaut https://toutsuite-api.ndiawtalla08.workers.dev)
  E2E_WAIT_SECONDS  durée d'attente de la validation administrateur (défaut 0)
  E2E_STATE         fichier d'état local du compte de test (jamais dans le dépôt)
Codes de sortie : 0 réussi, 1 échec, 2 boutique pas encore validée (relancer après validation).
"""
import asyncio, json, os, secrets, sys, time, urllib.request
from pathlib import Path
from playwright.async_api import async_playwright, expect

BASE = os.environ.get("E2E_BASE_URL", "http://localhost:8080").rstrip("/")
API = os.environ.get("E2E_API_URL", "https://toutsuite-api.ndiawtalla08.workers.dev").rstrip("/")
WAIT = int(os.environ.get("E2E_WAIT_SECONDS", "0"))
STATE = Path(os.environ.get("E2E_STATE", "/tmp/e2e-store-approval/state.json"))
SHOTS = STATE.parent / "screenshots"
NOTICE = "[role=status].notice"


def public_store(name):
    """The store as the public directory API returns it, or None while it is not validated."""
    req = urllib.request.Request(f"{API}/stores", headers={"User-Agent": "toutsuite-e2e"})
    with urllib.request.urlopen(req, timeout=20) as res:
        stores = json.load(res).get("stores", [])
    return next((s for s in stores if s.get("name") == name), None)


def log(message):
    print(message, flush=True)


async def sign_up_and_request_store(page, state):
    await page.goto(f"{BASE}/mon-compte", wait_until="networkidle")
    await page.get_by_role("button", name="Créer un compte").click()
    await page.fill("input[name=full_name]", "Vendeur Test E2E")
    await page.fill("input[name=email]", state["email"])
    await page.fill("input[name=password]", state["password"])
    await page.get_by_role("button", name="Créer mon compte").click()
    await page.get_by_role("link", name="Mes boutiques").first.wait_for(timeout=30000)
    await page.goto(f"{BASE}/creer-boutique", wait_until="networkidle")
    await page.get_by_label("Nom de la boutique").fill(state["store"])
    await page.get_by_label("Description").fill("Boutique de test pour la notification de validation.")
    await page.get_by_role("button", name="Demander la publication").click()
    await page.get_by_role("heading", name="Demande enregistrée").wait_for(timeout=30000)


async def sign_in(page, state):
    await page.goto(f"{BASE}/mon-compte", wait_until="networkidle")
    await page.fill("input[name=email]", state["email"])
    await page.fill("input[name=password]", state["password"])
    await page.locator("main").get_by_role("button", name="Me connecter", exact=True).click()
    await page.get_by_role("link", name="Mes boutiques").first.wait_for(timeout=30000)


async def main():
    SHOTS.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 390, "height": 844})
        page = await context.new_page()

        if STATE.exists():
            state = json.loads(STATE.read_text())
            await sign_in(page, state)
            log(f"compte de test repris : {state['email']}")
        else:
            stamp = int(time.time())
            state = {"email": f"e2e-validation-{stamp}@example.com", "password": secrets.token_urlsafe(12) + "aA1!", "store": f"Boutique E2E {stamp}"}
            await sign_up_and_request_store(page, state)
            STATE.write_text(json.dumps(state))
            STATE.chmod(0o600)
            log(f"compte de test créé : {state['email']} — boutique en attente : « {state['store']} »")

        store = public_store(state["store"])
        if not store:
            # Rule: a pending store never triggers the notification.
            await page.goto(f"{BASE}/", wait_until="networkidle")
            await page.wait_for_timeout(4000)
            await expect(page.locator(NOTICE)).to_have_count(0)
            log("boutique en attente : aucune notification affichée (attendu)")
            deadline = time.time() + WAIT
            if WAIT:
                log(f"ACTION REQUISE : validez « {state['store']} » dans Administration › Boutiques (attente jusqu'à {WAIT // 60} min)")
            while not store and time.time() < deadline:
                await asyncio.sleep(20)
                try:
                    store = public_store(state["store"])
                except OSError:
                    pass
            if not store:
                log(f"NON VALIDÉE : « {state['store']} » n'est pas dans l'annuaire public. Validez-la puis relancez ce test.")
                await browser.close()
                return 2
        store_id = store["id"]
        log(f"boutique validée dans l'annuaire public : {store_id}")

        # 1. The seller sees the notification, naming the validated store.
        await page.goto(f"{BASE}/", wait_until="networkidle")
        notice = page.locator(NOTICE)
        await expect(notice).to_have_count(1, timeout=30000)
        await expect(notice).to_contain_text(state["store"])
        await expect(notice).to_contain_text("validée")
        await page.screenshot(path=str(SHOTS / "1_notification.png"))
        log("notification affichée au vendeur")

        # 2. Its link targets the seller's own store page, and opens it.
        link = notice.get_by_role("link", name="Voir ma boutique")
        await expect(link).to_have_attribute("href", f"/boutique/{store_id}")
        await link.click()
        await page.wait_for_url(f"{BASE}/boutique/{store_id}", timeout=20000)
        await expect(page.get_by_role("heading", level=1, name=state["store"])).to_be_visible(timeout=30000)
        await page.screenshot(path=str(SHOTS / "2_boutique.png"))
        log(f"le lien ouvre la bonne page : /boutique/{store_id}")

        # 3. The store is listed in the public directory page.
        await page.goto(f"{BASE}/boutiques", wait_until="networkidle")
        await expect(page.get_by_text(state["store"]).first).to_be_visible(timeout=30000)
        log("boutique présente dans l'annuaire public")

        # 4. Shown once: it does not come back after being opened.
        await page.goto(f"{BASE}/", wait_until="networkidle")
        await page.wait_for_timeout(4000)
        await expect(page.locator(NOTICE)).to_have_count(0)
        log("notification non réaffichée après ouverture")

        # 5. A visitor (no session) never sees it.
        visitor = await (await browser.new_context()).new_page()
        await visitor.goto(f"{BASE}/", wait_until="networkidle")
        await visitor.wait_for_timeout(4000)
        await expect(visitor.locator(NOTICE)).to_have_count(0)
        log("visiteur non connecté : aucune notification")

        await browser.close()
        log("TEST RÉUSSI")
        return 0


try:
    sys.exit(asyncio.run(main()))
except Exception as error:  # assertion or navigation failure
    log(f"TEST ÉCHOUÉ : {error}")
    sys.exit(1)
