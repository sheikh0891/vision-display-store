import { z } from 'zod'

export const storeApplicationInput = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().min(10).max(2000),
  category: z.string().trim().min(1).max(80),
  plan: z.enum(['starter', 'pro', 'premium']),
}).strict()

export function storeSlug(name: string) {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64).replace(/-$/g, '')
}