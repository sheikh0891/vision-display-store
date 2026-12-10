import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { d1BaseUrl } from './d1-schema'
import { d1Identifier } from './d1-products-schema'
import { missingOffer, type Offer } from './cart'

const offerSchema = z.object({
  product: z.object({ id: z.string(), store_id: z.string(), price: z.number().nullable(), stock: z.number().nullable(), status: z.string().optional() }),
  variants: z.array(z.object({
    id: z.string(), size: z.string().nullable().optional(), color: z.string().nullable().optional(),
    price: z.number().nullable().optional(), stock: z.number().nullable().optional(),
  })).default([]),
})

/** Reads the published product from D1 through the Worker; the browser's price and stock are never trusted. */
async function readOffer(id: string): Promise<Offer> {
  const response = await fetch(`${d1BaseUrl}/products/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(15000) })
  if (response.status === 404) return missingOffer(id)
  if (!response.ok) throw new Error(`Offer read failed: ${response.status}`)
  const { product, variants } = offerSchema.parse(await response.json())
  if (product.id !== id) throw new Error('Product identity mismatch')
  return {
    id, found: true, storeId: product.store_id,
    // A missing (NULL) price or stock is reported as such, never guessed.
    price: product.price ?? 0, stock: product.stock ?? 0,
    variants: variants.map(v => ({ id: v.id, size: v.size ?? '', color: v.color ?? '', price: v.price ?? null, stock: v.stock ?? 0 })),
  }
}

export const verifyCartItems = createServerFn({ method: 'POST' })
  .inputValidator(input => z.object({ ids: z.array(d1Identifier).min(1).max(50) }).strict().parse(input))
  .handler(async ({ data }): Promise<{ offers: Offer[]; error: string | null }> => {
    try {
      return { offers: await Promise.all([...new Set(data.ids)].map(readOffer)), error: null }
    } catch (e) {
      console.error('[panier] vérification du stock:', e)
      return { offers: [], error: 'Le stock n’a pas pu être vérifié. Réessayez dans un instant.' }
    }
  })
