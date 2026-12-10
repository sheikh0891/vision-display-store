import { describe, expect, it, beforeEach } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { routes } from '../../cloudflare/api/src/modules'

// Real SQLite with every D1 migration applied, so the cart SQL is exercised against the true schema.
const dir = 'cloudflare/api/migrations'
function database() {
  const sql = new DatabaseSync(':memory:')
  sql.exec('PRAGMA foreign_keys = ON')
  for (const file of readdirSync(dir).sort()) sql.exec(readFileSync(`${dir}/${file}`, 'utf8'))
  const prepare = text => {
    const query = text.replace(/\?(\d+)/g, (_, n) => `?${n}`)
    const s = { values: [], bind(...v) { this.values = v; return this },
      async first() { return sql.prepare(query).get(...this.values) ?? null },
      async all() { return { results: sql.prepare(query).all(...this.values) } },
      async run() { sql.prepare(query).run(...this.values); return { meta: {} } } }
    return s
  }
  return { sql, DB: { prepare, async batch(items) { sql.exec('BEGIN'); try { for (const i of items) await i.run(); sql.exec('COMMIT') } catch (e) { sql.exec('ROLLBACK'); throw e } return [] } } }
}
let db
const alice = { id: 'alice', email: 'a@example.org', role: 'user' }
const bob = { id: 'bob', email: 'b@example.org', role: 'user' }
async function call(method, user, data) {
  const req = new Request('https://example.org/me/cart', { method, ...(data === undefined ? {} : { body: JSON.stringify(data) }) })
  const handler = routes.find(r => r[0] === method && r[1] === '/me/cart')[2]
  return (await handler({ req, env: { DB: db.DB }, url: new URL(req.url), params: {}, user })).json()
}
beforeEach(() => {
  db = database()
  const columns = name => db.sql.prepare(`PRAGMA table_info(${name})`).all().filter(c => c.notnull && c.dflt_value == null && !c.pk).map(c => c.name)
  const insert = (table, row) => {
    for (const c of columns(table)) if (!(c in row)) row[c] = 'x'
    db.sql.prepare(`INSERT INTO ${table} (${Object.keys(row)}) VALUES (${Object.keys(row).map(() => '?')})`).run(...Object.values(row))
  }
  for (const u of ['alice', 'bob', 'seller']) insert('users', { id: u, email: `${u}@example.org` })
  insert('stores', { id: 's1', owner_id: 'seller', slug: 's1', name: 'Boutique', status: 'active' })
  insert('stores', { id: 's2', owner_id: 'seller', slug: 's2', name: 'En attente', status: 'pending' })
  const product = (id, over = {}) => insert('products', { id, store_id: 's1', name: id, price: 4888, stock: 2, status: 'published', ...over })
  product('cable'); product('gratuit', { price: 0 }); product('epuise', { stock: 0 }); product('brouillon', { status: 'draft' })
  product('cache', { store_id: 's2' }); product('robe', { price: 25000, stock: 0 })
  insert('product_variants', { id: 'robe-m', product_id: 'robe', size: 'M', color: 'Noir', price: 27000, stock: 3 })
  insert('product_variants', { id: 'robe-l', product_id: 'robe', size: 'L', color: 'Noir', price: null, stock: 0 })
})

describe('panier du compte dans D1', () => {
  it('exige une session pour lire et pour enregistrer', async () => {
    await expect(call('GET', null)).rejects.toMatchObject({ status: 401 })
    await expect(call('POST', null, { items: [] })).rejects.toMatchObject({ status: 401 })
  })
  it('enregistre le panier et le rend à un autre appareil du même compte', async () => {
    await call('POST', alice, { items: [{ product_id: 'cable', quantity: 2 }] })
    expect((await call('GET', alice)).items).toEqual([{ product_id: 'cable', variant_id: '', quantity: 2, store_id: 's1', price: 4888, stock: 2, size: '', color: '' }])
  })
  it('ne montre jamais le panier d’un autre compte', async () => {
    await call('POST', alice, { items: [{ product_id: 'cable', quantity: 1 }] })
    expect((await call('GET', bob)).items).toEqual([])
    await call('POST', bob, { items: [] })
    expect((await call('GET', alice)).items).toHaveLength(1)
  })
  it('limite la quantité au stock et ignore un prix envoyé par le navigateur', async () => {
    expect((await call('POST', alice, { items: [{ product_id: 'cable', quantity: 9 }] })).items[0].quantity).toBe(2)
    await expect(call('POST', alice, { items: [{ product_id: 'cable', quantity: 1, price: 1 }] })).rejects.toMatchObject({ status: 400 })
  })
  it('refuse ce qui n’est pas achetable : sans prix, épuisé, brouillon, boutique non validée, inconnu', async () => {
    const items = ['gratuit', 'epuise', 'brouillon', 'cache', 'inconnu'].map(product_id => ({ product_id, quantity: 1 }))
    expect((await call('POST', alice, { items })).items).toEqual([])
    expect((await call('GET', alice)).items).toEqual([])
  })
  it('applique le prix et le stock de la variante choisie', async () => {
    const saved = await call('POST', alice, { items: [
      { product_id: 'robe', variant_id: 'robe-m', quantity: 5 }, { product_id: 'robe', variant_id: 'robe-l', quantity: 1 },
      { product_id: 'robe', quantity: 1 }, { product_id: 'cable', variant_id: 'robe-m', quantity: 1 },
    ] })
    expect(saved.items).toEqual([{ product_id: 'robe', variant_id: 'robe-m', quantity: 3, store_id: 's1', price: 27000, stock: 3, size: 'M', color: 'Noir' }])
  })
  it('retire à la lecture un article devenu indisponible et suit le nouveau prix', async () => {
    await call('POST', alice, { items: [{ product_id: 'cable', quantity: 2 }] })
    db.sql.exec("UPDATE products SET price = 5000, stock = 1 WHERE id = 'cable'")
    expect((await call('GET', alice)).items[0]).toMatchObject({ quantity: 1, price: 5000, stock: 1 })
    db.sql.exec("UPDATE products SET stock = 0 WHERE id = 'cable'")
    expect((await call('GET', alice)).items).toEqual([])
  })
  it('vider le panier le vide sur tous les appareils', async () => {
    await call('POST', alice, { items: [{ product_id: 'cable', quantity: 1 }] })
    await call('POST', alice, { items: [] })
    expect((await call('GET', alice)).items).toEqual([])
  })
})
