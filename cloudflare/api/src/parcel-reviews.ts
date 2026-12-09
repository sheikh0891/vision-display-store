import { adminReviewUpdate, reviewInput } from '../../../src/lib/parcel-reviews-schema'
import { body, HttpError, id, json, requireAdmin, type Ctx } from './lib'

// Témoignages TOUT COLIS : seul un administrateur écrit ; le public ne lit que les témoignages publiés.
type Handler = (c: Ctx) => Promise<Response>
export const parcelReviewRoutes: [string, string, Handler][] = []
const r = (method: string, path: string, handler: Handler) => parcelReviewRoutes.push([method, path, handler])

const ID = /^[A-Za-z0-9_-]{1,64}$/
const PUBLIC = 'id, name, city, route, rating, text'
const audit = (c: Ctx, actor: string, action: string, target: string, label: string, details: unknown) =>
  c.env.DB.prepare('INSERT INTO admin_audit_log (id, actor_id, action, entity_type, entity_id, label, details) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id(), actor, action, 'parcel_review', target, label, JSON.stringify(details))
function reviewId(c: Ctx) {
  const value = c.params['id'] ?? ''
  if (!ID.test(value)) throw new HttpError(400, 'Identifiant invalide.')
  return value
}

r('GET', '/parcel-reviews', async c => {
  const { results } = await c.env.DB.prepare(`SELECT ${PUBLIC} FROM parcel_reviews WHERE published = 1 ORDER BY updated_at DESC LIMIT 12`).all()
  return json({ reviews: results })
})

r('GET', '/admin/parcel-reviews', async c => {
  requireAdmin(c)
  const { results } = await c.env.DB.prepare(`SELECT ${PUBLIC}, published, created_at, updated_at FROM parcel_reviews ORDER BY created_at DESC LIMIT 200`).all()
  return json({ reviews: results })
})

// Un nouveau témoignage n'est jamais public à la création : la publication est une action distincte.
r('POST', '/admin/parcel-reviews', async c => {
  const admin = requireAdmin(c)
  const parsed = reviewInput.safeParse(await body(c.req))
  if (!parsed.success) throw new HttpError(400, 'Témoignage invalide.')
  const d = parsed.data
  const newId = id()
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO parcel_reviews (id, name, city, route, rating, text, published) VALUES (?, ?, ?, ?, ?, ?, 0)').bind(newId, d.name, d.city, d.route || null, d.rating, d.text),
    audit(c, admin.id, 'parcel_review_create', newId, d.name, { rating: d.rating }),
  ])
  return json({ id: newId, published: false }, 201)
})

r('PATCH', '/admin/parcel-reviews/:id', async c => {
  const admin = requireAdmin(c)
  const target = reviewId(c)
  const parsed = adminReviewUpdate.safeParse(await body(c.req))
  if (!parsed.success) throw new HttpError(400, 'Modification invalide.')
  const d = parsed.data
  const row = await c.env.DB.prepare('SELECT id, name, city, route, rating, text, published FROM parcel_reviews WHERE id = ?').bind(target)
    .first<{ id: string; name: string; city: string; route: string | null; rating: number; text: string; published: number }>()
  if (!row) throw new HttpError(404, 'Témoignage introuvable.')
  const published = d.published === undefined ? row.published : d.published ? 1 : 0
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE parcel_reviews SET name = ?, city = ?, route = ?, rating = ?, text = ?, published = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(d.name ?? row.name, d.city ?? row.city, d.route === undefined ? row.route : d.route || null, d.rating ?? row.rating, d.text ?? row.text, published, target),
    audit(c, admin.id, published !== row.published ? (published ? 'parcel_review_publish' : 'parcel_review_unpublish') : 'parcel_review_update', target, d.name ?? row.name, { published: Boolean(published) }),
  ])
  return json({ id: target, published: Boolean(published) })
})

r('DELETE', '/admin/parcel-reviews/:id', async c => {
  const admin = requireAdmin(c)
  const target = reviewId(c)
  const row = await c.env.DB.prepare('SELECT id, name FROM parcel_reviews WHERE id = ?').bind(target).first<{ id: string; name: string }>()
  if (!row) throw new HttpError(404, 'Témoignage introuvable.')
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM parcel_reviews WHERE id = ?').bind(target),
    audit(c, admin.id, 'parcel_review_delete', target, row.name, {}),
  ])
  return json({ ok: true })
})
