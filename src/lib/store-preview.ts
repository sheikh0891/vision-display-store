import { z } from 'zod'
import type { SellerProduct, SellerStore } from './d1-products-schema'

/** Only owner-read stores can select products, including private drafts. */
export function storePreviewProducts(store: SellerStore | undefined, products: SellerProduct[]) {
  if (!store) return []
  return products.filter(product => product.store_id === store.id && product.status !== 'archived')
}

const text = z.string().nullable().optional()
export const previewSnapshotSchema = z.object({
  store: z.object({ name: z.string(), description: text, logo_url: text, status: z.enum(['pending', 'active', 'suspended', 'rejected']) }),
  products: z.array(z.object({ id: z.string(), name: z.string(), description: text, price: z.number(), old_price: z.number().nullable().optional(), status: z.enum(['draft', 'published']), image: text, image_key: text, images: z.array(z.string()).optional() })),
})
export type PreviewSnapshot = z.infer<typeof previewSnapshotSchema>

/** What a preview shows, and nothing else: no account, owner or stock data ever enters a shared copy. */
export function previewSnapshot(store: SellerStore, products: SellerProduct[]): PreviewSnapshot {
  return previewSnapshotSchema.parse({
    store: { name: store.name, description: store.description ?? null, logo_url: store.logo_url ?? null, status: store.status },
    products: storePreviewProducts(store, products).map(p => ({ id: p.id, name: p.name, description: p.description ?? null, price: p.price, old_price: p.old_price ?? null, status: p.status, image: p.image ?? null, image_key: p.image_key ?? null, images: p.images ?? [] })),
  })
}

/** Share links carry a 256-bit secret; only its SHA-256 fingerprint is stored. */
export const previewTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
export function newPreviewToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export async function hashPreviewToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}
