import { describe, expect, it } from 'vitest'
import { products, type Product } from '@/lib/catalog'
import { promotionCategories, promotionOffers } from '@/lib/promotions'

const base = products[0]!
const make = (id: string, price: number, oldPrice: number, discount: number, category = 'Mode'): Product => ({ ...base, id, price, oldPrice, discount, category }) as Product
const list = [make('a', 25000, 30000, 17), make('b', 35000, 0, 0), make('c', 9000, 10000, 10, 'Beauté'), make('d', 50000, 100000, 50, 'Maison'), make('e', 20000, 20000, 5)]

describe('promotions', () => {
  it('shows only products with a real crossed-out price above the current price', () => {
    expect(promotionOffers(list).map(p => p.id)).toEqual(['d', 'a', 'c'])
  })
  it('sorts by lowest price or biggest saving on request', () => {
    expect(promotionOffers(list, { sort: 'price' }).map(p => p.id)).toEqual(['c', 'a', 'd'])
    expect(promotionOffers(list, { sort: 'saving' }).map(p => p.id)).toEqual(['d', 'a', 'c'])
  })
  it('filters by category and lists only categories that have an offer', () => {
    expect(promotionOffers(list, { category: 'Beauté' }).map(p => p.id)).toEqual(['c'])
    expect(promotionCategories(list)).toEqual(['Beauté', 'Maison', 'Mode'])
  })
})
