import { describe, expect, it } from 'vitest'
import { products, type Product } from '@/lib/catalog'
import { acknowledgeAlert, newPromotions, parseAlert, subscribeAlert } from '@/lib/promotion-alerts'

const base = products[0]!
const make = (id: string, price: number, oldPrice: number, discount: number): Product => ({ ...base, id, price, oldPrice, discount }) as Product
const online = [make('a', 25000, 30000, 17), make('plain', 35000, 0, 0)]
const later = [...online, make('b', 9000, 10000, 10), make('plain2', 5000, 0, 0)]

describe('alerte promotions', () => {
  it('never alerts a visitor who did not subscribe', () => {
    expect(newPromotions(later, { subscribed: false, seen: [] })).toEqual([])
    expect(newPromotions(later, parseAlert(null))).toEqual([])
    expect(newPromotions(later, parseAlert('not json'))).toEqual([])
  })
  it('alerts a subscriber only for promotions published after subscribing', () => {
    const alert = subscribeAlert(online)
    expect(newPromotions(online, alert)).toEqual([])
    expect(newPromotions(later, alert).map(p => p.id)).toEqual(['b'])
  })
  it('does not alert for a new product without a real crossed-out price', () => {
    expect(newPromotions([...online, make('plain3', 1000, 0, 0)], subscribeAlert(online))).toEqual([])
  })
  it('shows each new promotion once: a read alert does not come back', () => {
    const read = acknowledgeAlert(later, subscribeAlert(online))
    expect(newPromotions(later, read)).toEqual([])
    expect(newPromotions(later, parseAlert(JSON.stringify(read)))).toEqual([])
  })
})
