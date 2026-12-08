import { describe, expect, it } from "vitest";
import { routes } from "../../cloudflare/api/src/modules";
import { newReference } from "../../cloudflare/api/src/parcels";
import { PARCEL_REFERENCE, parcelInput } from "@/lib/parcels-schema";

const customer = { id: "client-1", email: "client@example.org", role: "user" };
const admin = { id: "admin-1", email: "admin@example.org", role: "admin" };
const valid = { sender_name: "Awa Diop", sender_phone: "+221 77 000 00 00", origin_city: "Dakar", recipient_name: "Moussa Fall", recipient_phone: "+221 76 111 11 11", destination_city: "Thiès", destination_country: "Sénégal", weight_kg: 2.5, description: "Vêtements" };

function setup(method, pattern, { data, user = customer, params = {}, rows = {}, changes = 1 } = {}) {
  const writes = [];
  const db = {
    prepare(sql) {
      return {
        sql, values: [],
        bind(...v) { this.values = v; return this; },
        async first() { for (const [key, value] of Object.entries(rows)) if (sql.includes(key)) return value; return null; },
        async all() { return { results: [] }; },
        async run() { writes.push(this); return { meta: { changes } }; },
      };
    },
    async batch(items) { writes.push(...items); return []; },
  };
  const req = new Request("https://example.org/x", { method, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
  const handler = routes.find((rt) => rt[0] === method && rt[1] === pattern)?.[2];
  if (!handler) throw new Error(`Route absente : ${method} ${pattern}`);
  return { writes, run: () => handler({ req, env: { DB: db }, url: new URL(req.url), params, user }) };
}
const stored = { id: "p1", reference: "TC-ABCD2345", status: "pending", quote_amount: null, admin_note: null };

describe("TOUT COLIS", () => {
  it("génère des références de suivi au format TC- suivi de 8 caractères", () => {
    for (let i = 0; i < 50; i++) expect(newReference()).toMatch(PARCEL_REFERENCE);
  });

  it("refuse une demande sans session et n’écrit rien", async () => {
    const t = setup("POST", "/parcels", { data: valid, user: null });
    await expect(t.run()).rejects.toMatchObject({ status: 401 });
    expect(t.writes).toHaveLength(0);
  });

  it("enregistre la demande pour le client connecté, en attente et sans prix", async () => {
    const t = setup("POST", "/parcels", { data: valid, rows: { "FROM parcel_requests WHERE id = ? AND user_id = ?": { ...stored } } });
    const res = await t.run();
    expect(res.status).toBe(201);
    const insert = t.writes[0];
    expect(insert.sql).not.toMatch(/status|quote_amount/);
    expect(insert.values[2]).toBe("client-1");
    expect(insert.values[10]).toBe(2500);
  });

  it("ne laisse pas le client choisir le statut, le prix ou le propriétaire", () => {
    for (const extra of [{ status: "delivered" }, { quote_amount: 1 }, { user_id: "autre" }])
      expect(parcelInput.safeParse({ ...valid, ...extra }).success).toBe(false);
  });

  it("limite à 10 demandes par jour et par compte", async () => {
    const t = setup("POST", "/parcels", { data: valid, changes: 0 });
    await expect(t.run()).rejects.toMatchObject({ status: 429 });
    expect(t.writes[0].sql).toContain("< 10");
  });

  it("n’accepte un devis que s’il existe, et seulement pour son propriétaire", async () => {
    const refused = setup("POST", "/me/parcels/:id/accept", { params: { id: "p1" }, changes: 0 });
    await expect(refused.run()).rejects.toMatchObject({ status: 409 });
    const update = refused.writes[0];
    expect(update.sql).toContain("user_id = ?");
    expect(update.sql).toContain("status = 'quoted' AND quote_amount IS NOT NULL");
    expect(update.values).toEqual(["confirmed", "p1", "client-1"]);
  });

  it("n’autorise l’annulation qu’avant la prise en charge", async () => {
    const t = setup("POST", "/me/parcels/:id/cancel", { params: { id: "p1" }, changes: 0 });
    await expect(t.run()).rejects.toMatchObject({ status: 409 });
    expect(t.writes[0].sql).toContain("status IN ('pending','quoted')");
  });

  it("le suivi public ne renvoie ni nom, ni téléphone, ni contenu, ni prix", async () => {
    const t = setup("GET", "/parcels/track/:reference", { user: null, params: { reference: "tc-abcd2345" }, rows: { "WHERE reference = ?": { reference: "TC-ABCD2345", status: "in_transit" } } });
    expect((await t.run()).status).toBe(200);
    const sql = routes.find((rt) => rt[1] === "/parcels/track/:reference")[2].toString();
    for (const secret of ["sender_name", "sender_phone", "recipient_name", "recipient_phone", "description", "quote_amount"]) expect(sql).not.toContain(secret);
    await expect(setup("GET", "/parcels/track/:reference", { user: null, params: { reference: "1 OR 1=1" } }).run()).rejects.toMatchObject({ status: 400 });
  });

  it("réserve la liste et les devis aux administrateurs", async () => {
    await expect(setup("GET", "/admin/parcels").run()).rejects.toMatchObject({ status: 403 });
    const t = setup("PATCH", "/admin/parcels/:id", { params: { id: "p1" }, data: { quote_amount: 5000 } });
    await expect(t.run()).rejects.toMatchObject({ status: 403 });
    expect(t.writes).toHaveLength(0);
  });

  it("un devis de 5 000 FCFA saisi par l’administrateur passe la demande en « devis envoyé » et est journalisé", async () => {
    const t = setup("PATCH", "/admin/parcels/:id", { user: admin, params: { id: "p1" }, data: { quote_amount: 5000 }, rows: { "FROM parcel_requests WHERE id = ?": { ...stored } } });
    const res = await t.run();
    expect(await res.json()).toMatchObject({ status: "quoted", quote_amount: 5000 });
    expect(t.writes[0].values).toEqual(["quoted", 5000, null, "p1"]);
    expect(t.writes[1].sql).toContain("INSERT INTO admin_audit_log");
  });

  it("refuse d’envoyer un devis sans montant", async () => {
    const t = setup("PATCH", "/admin/parcels/:id", { user: admin, params: { id: "p1" }, data: { status: "quoted" }, rows: { "FROM parcel_requests WHERE id = ?": { ...stored } } });
    await expect(t.run()).rejects.toMatchObject({ status: 400 });
    expect(t.writes).toHaveLength(0);
  });
});
