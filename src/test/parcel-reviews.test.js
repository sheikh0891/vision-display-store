import { describe, expect, it } from "vitest";
import { routes } from "../../cloudflare/api/src/modules";
import { adminReviewUpdate, reviewInput } from "@/lib/parcel-reviews-schema";

const admin = { id: "admin-1", email: "admin@example.org", role: "admin" };
const valid = { name: "Awa D.", city: "Dakar", route: "Dakar → Thiès", rating: 5, text: "Colis bien arrivé, merci." };
const stored = { id: "r1", ...valid, published: 0 };

function setup(method, pattern, { data, user = admin, params = {}, row = stored } = {}) {
  const writes = [], reads = [];
  const db = {
    prepare(sql) {
      return {
        sql, values: [],
        bind(...v) { this.values = v; return this; },
        async first() { return row; },
        async all() { reads.push(sql); return { results: [] }; },
        async run() { writes.push(this); return { meta: { changes: 1 } }; },
      };
    },
    async batch(items) { writes.push(...items); return []; },
  };
  const req = new Request("https://example.org/x", { method, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
  const handler = routes.find((rt) => rt[0] === method && rt[1] === pattern)?.[2];
  if (!handler) throw new Error(`Route absente : ${method} ${pattern}`);
  return { writes, reads, run: () => handler({ req, env: { DB: db }, url: new URL(req.url), params, user }) };
}

describe("Témoignages TOUT COLIS", () => {
  it("ne montre au public que les témoignages publiés, sans session", async () => {
    const test = setup("GET", "/parcel-reviews", { user: null });
    await test.run();
    expect(test.reads[0]).toContain("WHERE published = 1");
  });

  it("réserve la lecture complète et toutes les écritures aux administrateurs", async () => {
    for (const user of [null, { id: "u1", email: "u@example.org", role: "user" }]) {
      for (const [method, pattern, data] of [
        ["GET", "/admin/parcel-reviews"],
        ["POST", "/admin/parcel-reviews", valid],
        ["PATCH", "/admin/parcel-reviews/:id", { published: true }],
        ["DELETE", "/admin/parcel-reviews/:id"],
      ]) {
        const test = setup(method, pattern, { data, user, params: { id: "r1" } });
        await expect(test.run()).rejects.toMatchObject({ status: user ? 403 : 401 });
        expect(test.writes).toHaveLength(0);
      }
    }
  });

  it("crée toujours un témoignage non publié", async () => {
    const test = setup("POST", "/admin/parcel-reviews", { data: valid });
    const response = await test.run();
    expect((await response.json()).published).toBe(false);
    expect(test.writes[0].sql).toContain("VALUES (?, ?, ?, ?, ?, ?, 0)");
    expect(reviewInput.safeParse({ ...valid, published: true }).success).toBe(false);
  });

  it("publie puis retire un témoignage sans changer son contenu", async () => {
    const publish = setup("PATCH", "/admin/parcel-reviews/:id", { data: { published: true }, params: { id: "r1" } });
    await publish.run();
    expect(publish.writes[0].values).toEqual([valid.name, valid.city, valid.route, 5, valid.text, 1, "r1"]);
    const withdraw = setup("PATCH", "/admin/parcel-reviews/:id", { data: { published: false }, params: { id: "r1" }, row: { ...stored, published: 1 } });
    await withdraw.run();
    expect(withdraw.writes[0].values[5]).toBe(0);
    expect(withdraw.writes[1].values[2]).toBe("parcel_review_unpublish");
  });

  it("modifie le texte sans publier un témoignage non publié", async () => {
    const test = setup("PATCH", "/admin/parcel-reviews/:id", { data: { text: "Service sérieux et rapide." }, params: { id: "r1" } });
    await test.run();
    expect(test.writes[0].values[4]).toBe("Service sérieux et rapide.");
    expect(test.writes[0].values[5]).toBe(0);
  });

  it("refuse les notes hors de 1 à 5, les textes trop courts et les modifications vides", () => {
    expect(reviewInput.safeParse({ ...valid, rating: 6 }).success).toBe(false);
    expect(reviewInput.safeParse({ ...valid, rating: 0 }).success).toBe(false);
    expect(reviewInput.safeParse({ ...valid, text: "Bien" }).success).toBe(false);
    expect(adminReviewUpdate.safeParse({}).success).toBe(false);
  });

  it("supprime un témoignage et le consigne dans le journal", async () => {
    const test = setup("DELETE", "/admin/parcel-reviews/:id", { params: { id: "r1" } });
    await test.run();
    expect(test.writes[0].sql).toContain("DELETE FROM parcel_reviews");
    expect(test.writes[1].values[2]).toBe("parcel_review_delete");
  });
});
