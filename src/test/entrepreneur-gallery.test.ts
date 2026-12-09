import { describe, expect, it } from 'vitest'
import { entrepreneurGallery } from '@/lib/entrepreneur-gallery'
import { products, shops, type Product, type Shop } from '@/lib/catalog'

const shop = shops[0]
const product = products[0]
if (!shop || !product) throw new Error('Fixtures required')
const stores: Shop[] = [{ ...shop, id: 'a', name: 'Même nom' }, { ...shop, id: 'b', name: 'Même nom' }, { ...shop, id: 'empty' }]
const own: Product[] = [{ ...product, id: 'pa', storeId: 'a', store: 'Même nom' }, { ...product, id: 'pb', storeId: 'b', store: 'Même nom' }, { ...product, id: 'no-owner', store: 'Même nom' }]
describe('galerie entrepreneurs', () => {
  it('joins products strictly to their own store even when two store names are identical', () => {
    expect(entrepreneurGallery(stores, own).map(e => ({ id: e.shop.id, products: e.products.map(p => p.id) }))).toEqual([{ id: 'a', products: ['pa'] }, { id: 'b', products: ['pb'] }])
  })
  it('does not invent stores or products when the public catalog is empty', () => {
    expect(entrepreneurGallery([], [])).toEqual([])
    expect(entrepreneurGallery(stores, [])).toEqual([])
  })
})
