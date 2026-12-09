import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { adminReviewSchema, adminReviewUpdate, reviewInput, reviewSchema, type AdminParcelReview, type ParcelReview } from './parcel-reviews-schema'
import { D1AccessError, d1Request, requireD1Session } from './d1-session.server'

const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)
const statusOf = (e: unknown) => (e instanceof D1AccessError ? e.status : 500)

/** Public: published testimonials only. Any failure yields an empty list, so nothing unverified is ever shown. */
export const readPublishedReviews = createServerFn({ method: 'GET' }).handler(async (): Promise<{ reviews: ParcelReview[] }> => {
  try {
    return { reviews: z.object({ reviews: z.array(reviewSchema) }).parse(await d1Request('/parcel-reviews')).reviews }
  } catch {
    return { reviews: [] }
  }
})

async function requireAdminSession() {
  const session = await requireD1Session()
  if (session.user.role !== 'admin') throw new D1AccessError(403, 'Accès réservé aux administrateurs.')
  return session
}
const adminError = (e: unknown) => {
  const status = statusOf(e)
  return { status, error: status === 401 ? 'Connexion requise ou session expirée.' : status === 403 ? 'Accès réservé aux administrateurs.' : status === 404 ? 'Les témoignages nécessitent la migration 0014 et la mise à jour de votre API Cloudflare.' : status === 400 ? 'Vérifiez le prénom, la ville, la note (1 à 5) et le texte (10 caractères minimum).' : 'Les témoignages sont momentanément indisponibles. Rien n’a été enregistré.' }
}
type Write = { error: string | null; status: number }

export const readAdminReviews = createServerFn({ method: 'GET' }).handler(async (): Promise<{ reviews: AdminParcelReview[] } & Write> => {
  try {
    const { token } = await requireAdminSession()
    const { reviews } = z.object({ reviews: z.array(adminReviewSchema) }).parse(await d1Request('/admin/parcel-reviews', token))
    return { reviews, error: null, status: 200 }
  } catch (e) { return { reviews: [], ...adminError(e) } }
})
export const createAdminReview = createServerFn({ method: 'POST' }).inputValidator(reviewInput).handler(async ({ data }): Promise<Write> => {
  try {
    const { token } = await requireAdminSession()
    await d1Request('/admin/parcel-reviews', token, 'POST', data)
    return { error: null, status: 201 }
  } catch (e) { return adminError(e) }
})
export const updateAdminReview = createServerFn({ method: 'POST' }).inputValidator(z.object({ id: identifier, changes: adminReviewUpdate }).strict()).handler(async ({ data }): Promise<Write> => {
  try {
    const { token } = await requireAdminSession()
    await d1Request(`/admin/parcel-reviews/${data.id}`, token, 'PATCH', data.changes)
    return { error: null, status: 200 }
  } catch (e) { return adminError(e) }
})
export const deleteAdminReview = createServerFn({ method: 'POST' }).inputValidator(z.object({ id: identifier }).strict()).handler(async ({ data }): Promise<Write> => {
  try {
    const { token } = await requireAdminSession()
    await d1Request(`/admin/parcel-reviews/${data.id}`, token, 'DELETE')
    return { error: null, status: 200 }
  } catch (e) { return adminError(e) }
})
