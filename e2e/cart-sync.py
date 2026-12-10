"""Test de bout en bout : synchronisation du panier entre deux appareils.

Parcours réel (site + API Cloudflare + D1, aucune donnée simulée), avec le même compte
connecté sur deux appareils (un téléphone et un ordinateur) :
  1. ajout sur l'appareil A      -> l'article apparaît sur l'appareil B ;
  2. quantité modifiée sur A     -> la nouvelle quantité apparaît sur B ;
  3. suppression sur B           -> l'article disparaît de A, et ne revient pas après rechargement.
À chaque étape, le panier enregistré dans D1 est aussi relu directement par l'API.

Le panier d'origine du compte est remis en place à la fin ; le produit de test créé est supprimé.

Utilisation :  python3 e2e/cart-sync.py
Variables :
  E2E_BASE_URL    site testé (défaut http://localhost:8080)
  E2E_API_URL     API publique (défaut https://toutsuite-api.ndiawtalla08.workers.dev)
  E2E_STATE       fichier JSON {"email", "password"} du compte de test (jamais dans le dépôt)
  E2E_PRODUCT_ID  produit publié à utiliser (stock >= 2, prix > 0). Sans cette variable, un produit
                  temporaire est créé dans la première boutique validée du compte de test.
Codes de sortie : 0 réussi, 1 échec, 2 condition manquante (API sans panier, compte ou produit absent).
"""
import asyncio, json, os, sys, time
from pathlib import Path
import requests
from playwright.async_api import async_playwright, expect

BASE = os.environ.get("E2E_BASE_URL", "http://localhost:8080").rstrip("/")
API = os.environ.get("E2E_API_URL", "https://toutsuite-api.ndiawtalla08.workers.dev").rstrip("/")
STATE = Path(os.environ.get("E2E_STATE", "/tmp/e2e-cart-sync/state.json"))
SHOTS = Path("/tmp/e2e-cart-sync/screenshots")
SYNCED = "Panier enregistré dans votre compte"
REFRESH = "document.dispatchEvent(new Event('visibilitychange'))"  # what the browser fires when the tab is shown again


def log(message):
    print(message, flush=True)


def missing(message):
    log(f"CONDITION MANQUANTE : {message}")
    sys.exit(2)


class Account:
    """Direct API access with the test account's own session: reads D1's copy of the cart."""

    def __init__(self, state):
        r = requests.post(f"{API}/auth/login", json=state, timeout=20)
        if r.status_code != 200:
            missing("connexion du compte de test refusée par l'API.")
        self.headers = {"Authorization": f"Bearer {r.json()['token']}"}

    def cart(self):
        r = requests.get(f"{API}/me/cart", headers=self.headers, timeout=20)
        if r.status_code == 404:
            missing("l'API Cloudflare en ligne n'a pas encore le panier du compte (npm run migrate:remote puis npm run deploy).")
        r.raise_for_status()
        return r.json()["items"]

    def save(self, items):
        lines = [{"product_id": i["product_id"], "variant_id": i["variant_id"], "quantity": i["quantity"]} for i in items]
        requests.post(f"{API}/me/cart", headers=self.headers, json={"items": lines}, timeout=20).raise_for_status()

    def wait_quantity(self, product_id, expected, seconds=20):
        """Waits until D1 holds the expected quantity (0 = line absent)."""
        found = None
        deadline = time.time() + seconds
        while time.time() < deadline:
            found = next((i["quantity"] for i in self.cart() if i["product_id"] == product_id), 0)
            if found == expected:
                return
            time.sleep(1)
        raise AssertionError(f"D1 contient {found} au lieu de {expected} pour le produit {product_id}")

    def product(self):
        """A buyable product: the one given, or a temporary one in the account's first validated store."""
        given = os.environ.get("E2E_PRODUCT_ID")
        if given:
            r = requests.get(f"{API}/products/{given}", timeout=20)
            if r.status_code != 200:
                missing("E2E_PRODUCT_ID n'est pas un produit publié.")
            p = r.json()["product"]
            if p["price"] < 1 or p["stock"] < 2:
                missing("E2E_PRODUCT_ID doit avoir un prix et un stock d'au moins 2.")
            return {"id": given, "name": p["name"], "temporary": False}
        stores = requests.get(f"{API}/me/stores", headers=self.headers, timeout=20).json().get("stores", [])
        store = next((s for s in stores if s["status"] == "active"), None)
        if not store:
            missing("le compte de test n'a aucune boutique validée ; indiquez E2E_PRODUCT_ID.")
        name = f"Test synchro panier {int(time.time())}"
        r = requests.post(f"{API}/products", headers=self.headers, timeout=20, json={
            "store_id": store["id"], "category_id": None, "name": name, "description": "Produit temporaire du test de synchronisation.",
            "price": 4888, "old_price": None, "stock": 3, "status": "published", "images": []})
        r.raise_for_status()
        return {"id": r.json()["id"], "name": name, "temporary": True}

    def delete_product(self, product_id):
        requests.delete(f"{API}/products/{product_id}", headers=self.headers, timeout=20)


async def device(browser, state, viewport):
    context = await browser.new_context(viewport=viewport)
    page = await context.new_page()
    await page.goto(f"{BASE}/mon-compte", wait_until="domcontentloaded")
    await page.locator("input[name=email]").fill(state["email"], timeout=40000)
    await page.locator("input[name=password]").fill(state["password"])
    await page.locator("main").get_by_role("button", name="Me connecter", exact=True).click()
    await expect(page.get_by_role("button", name="Me déconnecter")).to_be_visible(timeout=45000)
    return page


async def open_cart(page):
    await page.goto(f"{BASE}/panier", wait_until="domcontentloaded")
    await expect(page.get_by_role("heading", name="Mon panier", exact=True)).to_be_visible(timeout=30000)


def row(page, name):
    return page.locator(".cart-row").filter(has_text=name)


async def refreshed(page, name, present, seconds=40):
    """Shows the tab again (as when the user comes back to it) until the line is present or gone."""
    deadline = time.time() + seconds
    while time.time() < deadline:
        await page.evaluate(REFRESH)
        await page.wait_for_timeout(2000)
        if (await row(page, name).count() > 0) == present:
            return
    raise AssertionError(f"« {name} » est {'absent' if present else 'encore présent'} sur l'autre appareil après {seconds} s")


async def run(account, state, product):
    name, pid = product["name"], product["id"]
    SHOTS.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        a = await device(browser, state, {"width": 390, "height": 844})    # téléphone
        b = await device(browser, state, {"width": 1280, "height": 849})   # ordinateur
        await open_cart(b)

        log("1. Ajout sur l'appareil A")
        await a.goto(f"{BASE}/produit/{pid}", wait_until="domcontentloaded")
        await expect(a.locator("main p[role=status]")).to_contain_text("En stock", timeout=40000)
        await a.locator("main").get_by_role("button", name="Ajouter au panier", exact=True).click()
        await expect(a.locator(".cart-count").first).not_to_have_text("0", timeout=30000)
        account.wait_quantity(pid, 1)
        await refreshed(b, name, present=True)
        await expect(row(b, name).locator(".quantity span")).to_have_text("1")
        await expect(b.locator("main p[role=status]")).to_contain_text(SYNCED)
        await b.screenshot(path=str(SHOTS / "1_ajout_visible_sur_B.png"))
        log("   OK : l'article ajouté sur A apparaît sur B, sans rechargement")

        log("2. Quantité modifiée sur l'appareil A")
        await open_cart(a)
        await expect(row(a, name)).to_be_visible(timeout=30000)
        await a.get_by_role("button", name=f"Augmenter {name}", exact=True).click()
        await expect(row(a, name).locator(".quantity span")).to_have_text("2")
        account.wait_quantity(pid, 2)
        await b.reload(wait_until="domcontentloaded")
        await expect(row(b, name).locator(".quantity span")).to_have_text("2", timeout=30000)
        await b.screenshot(path=str(SHOTS / "2_quantite_visible_sur_B.png"))
        log("   OK : la quantité 2 choisie sur A apparaît sur B après rechargement")

        log("3. Suppression sur l'appareil B")
        await b.get_by_role("button", name=f"Supprimer {name}", exact=True).click()
        await expect(row(b, name)).to_have_count(0)
        account.wait_quantity(pid, 0)
        await refreshed(a, name, present=False)
        await a.reload(wait_until="domcontentloaded")
        await expect(a.get_by_role("heading", name="Mon panier", exact=True)).to_be_visible(timeout=30000)
        await a.wait_for_timeout(4000)  # leaves time for a stale device copy to come back, which must not happen
        await expect(row(a, name)).to_have_count(0)
        account.wait_quantity(pid, 0)
        await a.screenshot(path=str(SHOTS / "3_suppression_visible_sur_A.png"))
        log("   OK : l'article supprimé sur B disparaît de A et ne revient pas après rechargement")
        await browser.close()


def main():
    if not STATE.exists():
        missing(f"fichier du compte de test absent : {STATE} (JSON avec email et password).")
    state = json.loads(STATE.read_text())
    state = {"email": state["email"], "password": state["password"]}
    account = Account(state)
    original = account.cart()  # exits with 2 when the API has no account cart yet
    product = account.product()
    code = 1
    try:
        account.save([i for i in original if i["product_id"] != product["id"]])
        asyncio.run(run(account, state, product))
        log("RÉUSSI : ajout, modification et suppression sont synchronisés entre les deux appareils.")
        code = 0
    except Exception as error:  # noqa: BLE001 - every failure must restore the cart and report
        log(f"ÉCHEC : {error}")
    finally:
        account.save(original)
        if product["temporary"]:
            account.delete_product(product["id"])
    sys.exit(code)


if __name__ == "__main__":
    main()
