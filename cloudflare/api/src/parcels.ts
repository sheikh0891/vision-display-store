import { adminParcelUpdate, parcelInput, PARCEL_REFERENCE } from '../../../src/lib/parcels-schema'
import { body, HttpError, id, json, requireAdmin, requireUser, type Ctx } from './lib'

// TOUT COLIS : demandes d'expédition. Le prix vient uniquement d'un devis saisi par un administrateur.
type Handler = (c: Ctx) => Promise<Response>
export const parcelRoutes: [string, string, Handler][] = []
const r = (method: string, path: string, handler: Handler) => parcelRoutes.push([method, path, handler])

const ID = /^[A-Za-z0-9_-]{1,64}$/
const COLUMNS = 'id, reference, sender_name, sender_phone, origin_city, recipient_name, recipient_phone, destination_city, destination_country, weight_grams, description, status, quote_amount, admin_note, created_at, updated_at'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const DAILY_LIMIT = 10

/** Référence de suivi non devinable : 8 caractères parmi 32, sans lettres ambiguës. */
export function newReference() {
  return 'TC-' + [...crypto.getRandomValues(new Uint8Array(8))].map(b => ALPHABET.charAt(b % 32)).join('')
}
function parcelId(c: Ctx) {
  const value = c.params['id'] ?? ''
  if (!ID.test(value)) throw new HttpError(400, 'Identifiant invalide.')
  return value
}

r('POST', '/parcels', async c => {
  const u = requireUser(c)
  const parsed = parcelInput.safeParse(await body(c.req))
  if (!parsed.success) throw new HttpError(400, 'Informations d’expédition invalides.')
  const d = parsed.data
  const newId = id()
  // L'insertion conditionnelle applique la limite quotidienne de façon atomique.
  const result = await c.env.DB.prepare(`INSERT INTO parcel_requests (id, reference, user_id, sender_name, sender_phone, origin_city, recipient_name, recipient_phone, destination_city, destination_country, weight_grams, description)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM parcel_requests WHERE user_id = ? AND created_at > datetime('now','-1 day')) < ${DAILY_LIMIT}`)
    .bind(newId, newReference(), u.id, d.sender_name, d.sender_phone, d.origin_city, d.recipient_name, d.recipient_phone, d.destination_city, d.destination_country, Math.round(d.weight_kg * 1000), d.description, u.id).run()
  if (!result.meta.changes) throw new HttpError(429, 'Trop de demandes aujourd’hui. Réessayez demain.')
  const parcel = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM parcel_requests WHERE id = ? AND user_id = ?`).bind(newId, u.id).first()
  if (!parcel) throw new HttpError(500, 'La demande n’a pas pu être confirmée.')
  return json({ parcel }, 201)
})

r('GET', '/me/parcels', async c => {
  const u = requireUser(c)
  const { results } = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM parcel_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`).bind(u.id).all()
  return json({ parcels: results })
})

// Le client ne peut qu'accepter un devis existant ou annuler avant la prise en charge ; jamais fixer un prix.
async function ownerTransition(c: Ctx, next: 'confirmed' | 'cancelled', from: string, refusal: string) {
  const u = requireUser(c)
  const target = parcelId(c)
  const result = await c.env.DB.prepare(`UPDATE parcel_requests SET status = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ? AND ${from}`).bind(next, target, u.id).run()
  if (!result.meta.changes) throw new HttpError(409, refusal)
  const parcel = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM parcel_requests WHERE id = ? AND user_id = ?`).bind(target, u.id).first()
  return json({ parcel })
}
r('POST', '/me/parcels/:id/accept', c => ownerTransition(c, 'confirmed', "status = 'quoted' AND quote_amount IS NOT NULL", 'Aucun devis à accepter pour cette expédition.'))
r('POST', '/me/parcels/:id/cancel', c => ownerTransition(c, 'cancelled', "status IN ('pending','quoted')", 'Cette expédition ne peut plus être annulée.'))

// Suivi public par référence : aucun nom, téléphone, contenu ni prix.
r('GET', '/parcels/track/:reference', async c => {
  const reference = (c.params['reference'] ?? '').toUpperCase()
  if (!PARCEL_REFERENCE.test(reference)) throw new HttpError(400, 'Référence invalide.')
  const parcel = await c.env.DB.prepare('SELECT reference, status, origin_city, destination_city, destination_country, created_at, updated_at FROM parcel_requests WHERE reference = ?').bind(reference).first()
  if (!parcel) throw new HttpError(404, 'Aucune expédition ne correspond à cette référence.')
  return json({ parcel })
})

r('GET', '/admin/parcels', async c => {
  requireAdmin(c)
  const { results } = await c.env.DB.prepare(`SELECT ${COLUMNS.split(', ').map(col => `p.${col}`).join(', ')}, u.email AS user_email
    FROM parcel_requests p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 200`).all()
  return json({ parcels: results })
})

r('PATCH', '/admin/parcels/:id', async c => {
  const admin = requireAdmin(c)
  const target = parcelId(c)
  const parsed = adminParcelUpdate.safeParse(await body(c.req))
  if (!parsed.success) throw new HttpError(400, 'Modification invalide.')
  const d = parsed.data
  const row = await c.env.DB.prepare('SELECT id, reference, status, quote_amount, admin_note FROM parcel_requests WHERE id = ?').bind(target)
    .first<{ id: string; reference: string; status: string; quote_amount: number | null; admin_note: string | null }>()
  if (!row) throw new HttpError(404, 'Expédition introuvable.')
  const quote = d.quote_amount ?? row.quote_amount
  // Un nouveau montant sur une demande en attente devient un devis envoyé au client.
  const status = d.status ?? (d.quote_amount !== undefined && row.status === 'pending' ? 'quoted' : row.status)
  if (['quoted', 'confirmed'].includes(status) && quote == null) throw new HttpError(400, 'Indiquez le montant du devis.')
  const note = d.admin_note === undefined ? row.admin_note : d.admin_note || null
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE parcel_requests SET status = ?, quote_amount = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?`).bind(status, quote, note, target),
    c.env.DB.prepare('INSERT INTO admin_audit_log (id, actor_id, action, entity_type, entity_id, label, details) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(id(), admin.id, 'parcel_update', 'parcel', target, row.reference, JSON.stringify({ from: row.status, to: status, quote_amount: quote })),
  ])
  return json({ ok: true, status, quote_amount: quote })
})
