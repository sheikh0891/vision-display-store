import { accountCartInput } from '../../../src/lib/account-cart-schema'
import { body, HttpError, json, requireUser, type Ctx } from './lib'

// Panier du compte : chaque route agit uniquement sur les lignes de l'utilisateur de la session.
// Le navigateur n'envoie que produit, variante et quantité ; prix, stock et boutique viennent toujours de D1.
type Handler = (c: Ctx) => Promise<Response>
export const cartRoutes: [string, string, Handler][] = []
const r = (method: string, path: string, handler: Handler) => cartRoutes.push([method, path, handler])

type Row = {
  product_id: string; variant_id: string; quantity: number
  store_id: string | null; price: number | null; stock: number | null; status: string | null; store_status: string | null
  variant_count: number; v_id: string | null; v_size: string | null; v_color: string | null; v_price: number | null; v_stock: number | null
}
const OFFER = `p.store_id, p.price, p.stock, p.status, s.status AS store_status,
  (SELECT COUNT(*) FROM product_variants pv WHERE pv.product_id = p.id) AS variant_count,
  v.id AS v_id, v.size AS v_size, v.color AS v_color, v.price AS v_price, v.stock AS v_stock`

/** Ligne achetable maintenant, avec la quantité ramenée au stock ; sinon null. */
function buyable(row: Row) {
  if (row.status !== 'published' || row.store_status !== 'active' || !row.store_id) return null
  if (row.variant_count > 0 ? !row.v_id : row.variant_id !== '') return null
  const price = row.v_id ? row.v_price ?? row.price : row.price
  const stock = row.v_id ? row.v_stock : row.stock
  if (!Number.isInteger(price) || price! < 1 || !Number.isInteger(stock) || stock! < 1) return null
  return {
    product_id: row.product_id, variant_id: row.variant_id, quantity: Math.min(row.quantity, stock!),
    store_id: row.store_id, price: price!, stock: stock!, size: row.v_size ?? '', color: row.v_color ?? '',
  }
}

async function readCart(c: Ctx, userId: string) {
  const { results } = await c.env.DB.prepare(`SELECT c.product_id, c.variant_id, c.quantity, ${OFFER}
    FROM cart_items c JOIN products p ON p.id = c.product_id JOIN stores s ON s.id = p.store_id
    LEFT JOIN product_variants v ON v.id = c.variant_id AND v.product_id = c.product_id
    WHERE c.user_id = ? ORDER BY c.position, c.updated_at LIMIT 100`).bind(userId).all<Row>()
  return results.flatMap(row => buyable(row) ?? [])
}

r('GET', '/me/cart', async c => json({ items: await readCart(c, requireUser(c).id) }))

/** Remplace le panier du compte par les lignes envoyées, après vérification de chacune dans D1. */
r('POST', '/me/cart', async c => {
  const user = requireUser(c)
  const parsed = accountCartInput.safeParse(await body(c.req))
  if (!parsed.success) throw new HttpError(400, 'Panier invalide.')
  const lines = new Map<string, { product_id: string; variant_id: string; quantity: number }>()
  for (const item of parsed.data.items) {
    const key = `${item.product_id}|${item.variant_id}`
    lines.set(key, { ...item, quantity: (lines.get(key)?.quantity ?? 0) + item.quantity })
  }
  const kept: NonNullable<ReturnType<typeof buyable>>[] = []
  for (const item of lines.values()) {
    const row = await c.env.DB.prepare(`SELECT ?1 AS product_id, ?2 AS variant_id, ?3 AS quantity, ${OFFER}
      FROM products p JOIN stores s ON s.id = p.store_id
      LEFT JOIN product_variants v ON v.id = ?2 AND v.product_id = p.id
      WHERE p.id = ?1`).bind(item.product_id, item.variant_id, item.quantity).first<Row>()
    const line = row && buyable(row)
    if (line) kept.push(line)
  }
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM cart_items WHERE user_id = ?').bind(user.id),
    ...kept.map((line, position) => c.env.DB.prepare(
      'INSERT INTO cart_items (user_id, product_id, variant_id, quantity, position) VALUES (?, ?, ?, ?, ?)',
    ).bind(user.id, line.product_id, line.variant_id, line.quantity, position)),
  ])
  return json({ items: kept })
})
