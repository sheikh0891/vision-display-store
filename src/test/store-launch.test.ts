import { describe, expect, it } from 'vitest'
import { storeLaunchProgress } from '@/lib/store-launch'
import { products, shops } from '@/lib/catalog'
import type { SellerStore } from '@/lib/d1-products-schema'
const product = products[0]
const shop = shops[0]
if (!product || !shop) throw new Error('Fixtures required')
const store: SellerStore = { id: shop.id, name: shop.name, slug: 'boutique', status: 'pending' }
const publicProducts = [{ ...product, storeId: shop.id }]
describe('parcours première boutique', () => {
  it('does not report a pending or refused store as public or in the gallery', () => {
    for (const status of ['pending', 'rejected', 'suspended'] as const) expect(storeLaunchProgress({ ...store, status }, [shop], publicProducts)).toEqual({ requested: true, publicStore: false, productCount: 0, inGallery: false })
  })
  it('requires a public store readback even after administrative approval', () => {
    expect(storeLaunchProgress({ ...store, status: 'active' }, [], publicProducts)).toEqual({ requested: true, publicStore: false, productCount: 0, inGallery: false })
  })
  it('only confirms the gallery once the active store has a public product assigned by its ID', () => {
    expect(storeLaunchProgress({ ...store, status: 'active' }, [shop], [])).toEqual({ requested: true, publicStore: true, productCount: 0, inGallery: false })
    expect(storeLaunchProgress({ ...store, status: 'active' }, [shop], publicProducts)).toEqual({ requested: true, publicStore: true, productCount: 1, inGallery: true })
  })
})
