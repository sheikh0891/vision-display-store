import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { adminParcelSchema, adminParcelUpdate, parcelInput, parcelSchema, PARCEL_REFERENCE, trackedParcelSchema, type AdminParcel, type Parcel } from './parcels-schema'
import { D1AccessError, d1Request, requireD1Session } from './d1-session.server'

const UNAVAILABLE = 'Le service TOUT COLIS sera disponible après la mise à jour de l’API. Aucune demande n’a été enregistrée.'
const SIGN_IN = 'Connectez-vous pour gérer vos expéditions.'
const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)
const statusOf = (e: unknown) => (e instanceof D1AccessError ? e.status : 500)

/** Records a shipping request for the signed-in customer; success only after the Worker's readback. */
export const createParcel = createServerFn({ method: 'POST' }).inputValidator(parcelInput).handler(async ({ data }): Promise<{ parcel: Parcel | null; error: string | null }> => {
  try {
    const { token } = await requireD1Session()
    const { parcel } = z.object({ parcel: parcelSchema }).parse(await d1Request('/parcels', token, 'POST', data))
    return { parcel, error: null }
  } catch (e) {
    const status = statusOf(e)
    return { parcel: null, error: status === 401 ? SIGN_IN : status === 404 ? UNAVAILABLE : status === 429 ? 'Vous avez atteint la limite de 10 demandes par jour. Réessayez demain.' : status === 400 ? 'Vérifiez les informations saisies : noms, téléphones, villes et poids.' : 'Votre demande n’a pas été enregistrée. Réessayez dans un instant.' }
  }
})

export type ParcelListStatus = 'ok' | 'unauthenticated' | 'unavailable' | 'error'
export const readMyParcels = createServerFn({ method: 'GET' }).handler(async (): Promise<{ status: ParcelListStatus; parcels: Parcel[]; error: string | null }> => {
  try {
    const { token } = await requireD1Session()
    const { parcels } = z.object({ parcels: z.array(parcelSchema) }).parse(await d1Request('/me/parcels', token))
    return { status: 'ok', parcels, error: null }
  } catch (e) {
    const status = statusOf(e)
    if (status === 401) return { status: 'unauthenticated', parcels: [], error: SIGN_IN }
    if (status === 404) return { status: 'unavailable', parcels: [], error: 'Le service TOUT COLIS sera disponible après la mise à jour de l’API.' }
    return { status: 'error', parcels: [], error: 'Vos expéditions sont momentanément indisponibles. Réessayez dans un instant.' }
  }
})

/** The customer may only accept an existing quote or cancel; the Worker scopes both to the owner. */
export const respondToParcel = createServerFn({ method: 'POST' }).inputValidator(z.object({ id: identifier, action: z.enum(['accept', 'cancel']) }).strict()).handler(async ({ data }): Promise<{ parcel: Parcel | null; error: string | null }> => {
  try {
    const { token } = await requireD1Session()
    const { parcel } = z.object({ parcel: parcelSchema }).parse(await d1Request(`/me/parcels/${data.id}/${data.action}`, token, 'POST'))
    return { parcel, error: null }
  } catch (e) {
    const status = statusOf(e)
    return { parcel: null, error: status === 401 ? SIGN_IN : status === 409 ? data.action === 'accept' ? 'Aucun devis à accepter pour cette expédition.' : 'Cette expédition ne peut plus être annulée.' : status === 404 ? UNAVAILABLE : 'L’action n’a pas été enregistrée. Réessayez dans un instant.' }
  }
})

/** Public tracking by reference: status and route only. */
export const trackParcel = createServerFn({ method: 'GET' }).inputValidator(z.object({ reference: z.string().trim().toUpperCase().regex(PARCEL_REFERENCE) }).strict()).handler(async ({ data }) => {
  try {
    const { parcel } = z.object({ parcel: trackedParcelSchema }).parse(await d1Request(`/parcels/track/${data.reference}`))
    return { parcel, error: null }
  } catch (e) {
    return { parcel: null, error: statusOf(e) === 404 ? 'Aucune expédition ne correspond à cette référence, ou le suivi n’est pas encore activé.' : 'Le suivi est momentanément indisponible. Réessayez dans un instant.' }
  }
})

async function requireAdminSession() {
  const session = await requireD1Session()
  if (session.user.role !== 'admin') throw new D1AccessError(403, 'Accès réservé aux administrateurs.')
  return session
}
const adminError = (e: unknown) => {
  const status = statusOf(e)
  return { status, error: status === 401 ? 'Connexion requise ou session expirée.' : status === 403 ? 'Accès réservé aux administrateurs.' : status === 404 ? 'TOUT COLIS nécessite la migration 0012 et la mise à jour de votre API Cloudflare.' : status === 400 ? 'Indiquez un montant de devis valide avant d’envoyer le devis.' : 'Les expéditions sont momentanément indisponibles.' }
}
export const readAdminParcels = createServerFn({ method: 'GET' }).handler(async (): Promise<{ parcels: AdminParcel[]; error: string | null; status: number }> => {
  try {
    const { token } = await requireAdminSession()
    const { parcels } = z.object({ parcels: z.array(adminParcelSchema) }).parse(await d1Request('/admin/parcels', token))
    return { parcels, error: null, status: 200 }
  } catch (e) { return { parcels: [], ...adminError(e) } }
})
export const updateAdminParcel = createServerFn({ method: 'POST' }).inputValidator(z.object({ id: identifier, changes: adminParcelUpdate }).strict()).handler(async ({ data }): Promise<{ error: string | null; status: number }> => {
  try {
    const { token } = await requireAdminSession()
    await d1Request(`/admin/parcels/${data.id}`, token, 'PATCH', data.changes)
    return { error: null, status: 200 }
  } catch (e) { return adminError(e) }
})
