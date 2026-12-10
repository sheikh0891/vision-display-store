import { z } from 'zod'

const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)
/** What a device may send: which product, which variant, how many. Never an owner, a price or a stock. */
export const accountCartInput = z.object({
  items: z.array(z.object({
    product_id: identifier,
    variant_id: z.union([identifier, z.literal('')]).default(''),
    quantity: z.number().int().min(1).max(9999),
  }).strict()).max(100),
}).strict()

/** What the Worker answers: buyable lines only, with the price and stock D1 holds right now. */
export const accountCartResponse = z.object({
  items: z.array(z.object({
    product_id: z.string(), variant_id: z.string(), quantity: z.number().int().min(1),
    store_id: z.string(), price: z.number().int().positive(), stock: z.number().int().positive(),
    size: z.string(), color: z.string(),
  })),
})
export type AccountCartLine = z.infer<typeof accountCartResponse>['items'][number]
