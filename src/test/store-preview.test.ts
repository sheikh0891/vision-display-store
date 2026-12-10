import { describe, expect, it } from 'vitest'
import { hashPreviewToken, newPreviewToken, previewSnapshot, previewTokenSchema, storePreviewProducts } from '@/lib/store-preview'
import type { SellerProduct, SellerStore } from '@/lib/d1-products-schema'

const store: SellerStore = { id: 'mine', name: 'Atelier', slug: 'atelier', status: 'pending' }
const product = (id: string, store_id: string, status: SellerProduct['status']): SellerProduct => ({ id, store_id, status, name: id, price: 2500, stock: 1 })
describe('aperçu privé de boutique', () => {
  it('includes private drafts and published products without changing their status', () => {
    const products = [product('draft', 'mine', 'draft'), product('live', 'mine', 'published'), product('old', 'mine', 'archived')]
    expect(storePreviewProducts(store, products).map(item => item.id)).toEqual(['draft', 'live'])
    expect(products[0]?.status).toBe('draft')
    expect(store.status).toBe('pending')
  })
  it('excludes products from another store even when store names match', () => {
    expect(storePreviewProducts(store, [product('other', 'other-store', 'draft'), product('own', 'mine', 'draft')]).map(item => item.id)).toEqual(['own'])
  })
  it('returns nothing without an owner-read store', () => {
    expect(storePreviewProducts(undefined, [product('private', 'mine', 'draft')])).toEqual([])
  })
  it('shares only the previewed boutique: drafts included, other boutiques and archived products excluded', () => {
    const shared = previewSnapshot(store, [product('draft', 'mine', 'draft'), product('other', 'other-store', 'published'), product('old', 'mine', 'archived')])
    expect(shared.products.map(item => [item.id, item.status])).toEqual([['draft', 'draft']])
    expect(shared.store).toEqual({ name: 'Atelier', description: null, logo_url: null, status: 'pending' })
    expect(JSON.stringify(shared)).not.toMatch(/store_id|stock|slug/)
  })
  it('makes an unguessable link whose stored fingerprint is not the link itself', async () => {
    const first = newPreviewToken(), second = newPreviewToken()
    expect(previewTokenSchema.safeParse(first).success).toBe(true)
    expect(first).not.toBe(second)
    const hash = await hashPreviewToken(first)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).not.toContain(first)
    expect(await hashPreviewToken(first)).toBe(hash)
    expect(previewTokenSchema.safeParse('court').success).toBe(false)
  })
})
