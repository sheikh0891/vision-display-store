import { z } from 'zod'

/** Shared by the website and the Cloudflare Worker: TOUT COLIS shipping requests. */
export const PARCEL_REFERENCE = /^TC-[A-HJ-NP-Z2-9]{8}$/
export const parcelStatuses = ['pending', 'quoted', 'confirmed', 'in_transit', 'delivered', 'cancelled'] as const
export type ParcelStatus = (typeof parcelStatuses)[number]
export const parcelStatusLabels: Record<ParcelStatus, string> = {
  pending: 'Demande reçue',
  quoted: 'Devis envoyé',
  confirmed: 'Devis accepté',
  in_transit: 'En cours d’acheminement',
  delivered: 'Livré',
  cancelled: 'Annulée',
}

const text = (min: number, max: number) => z.string().trim().min(min).max(max)
const phone = z.string().trim().regex(/^\+?[0-9 ]{7,20}$/)

// Never accepts an owner, a status or a price: the server derives them.
export const parcelInput = z.object({
  sender_name: text(2, 120),
  sender_phone: phone,
  origin_city: text(2, 80),
  recipient_name: text(2, 120),
  recipient_phone: phone,
  destination_city: text(2, 80),
  destination_country: text(2, 80),
  weight_kg: z.number().min(0.1).max(1000),
  description: text(3, 500),
}).strict()
export type ParcelInput = z.infer<typeof parcelInput>

export const parcelSchema = z.object({
  id: z.string().min(1),
  reference: z.string().regex(PARCEL_REFERENCE),
  sender_name: z.string(),
  sender_phone: z.string(),
  origin_city: z.string(),
  recipient_name: z.string(),
  recipient_phone: z.string(),
  destination_city: z.string(),
  destination_country: z.string(),
  weight_grams: z.number().int().positive(),
  description: z.string(),
  status: z.enum(parcelStatuses),
  quote_amount: z.number().int().positive().nullable(),
  admin_note: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})
export type Parcel = z.infer<typeof parcelSchema>
export const adminParcelSchema = parcelSchema.extend({ user_email: z.string().nullable() })
export type AdminParcel = z.infer<typeof adminParcelSchema>

/** Public tracking never carries names, phone numbers, contents or prices. */
export const trackedParcelSchema = z.object({
  reference: z.string().regex(PARCEL_REFERENCE),
  status: z.enum(parcelStatuses),
  origin_city: z.string(),
  destination_city: z.string(),
  destination_country: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
})
export type TrackedParcel = z.infer<typeof trackedParcelSchema>

export const adminParcelUpdate = z.object({
  status: z.enum(parcelStatuses).optional(),
  quote_amount: z.number().int().min(100).max(100_000_000).optional(),
  admin_note: z.string().trim().max(500).optional(),
}).strict().refine(v => v.status !== undefined || v.quote_amount !== undefined || v.admin_note !== undefined)

export const formatWeight = (grams: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(grams / 1000)} kg`
