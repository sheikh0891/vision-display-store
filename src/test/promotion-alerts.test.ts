import { describe, expect, it } from 'vitest'
import { products, type Product } from '@/lib/catalog'
import { acknowledgeAlert, newPromotions, parseAlert, subscribeAlert } from '@/lib/promotion-alerts'
import { becamePromotion } from '@/lib/promotions'
import { promotionPushMessage } from '@/lib/promotion-push.server'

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




describe('envoi de la notification de promotion', () => {
  const offer = { status: 'published', price: 8000, old_price: 10000 }
  it('is sent when a published product gains a crossed-out price above its price', () => {
    expect(becamePromotion(undefined, offer)).toBe(true)
    expect(becamePromotion({ status: 'published', price: 10000, old_price: null }, offer)).toBe(true)
    expect(becamePromotion({ ...offer, status: 'draft' }, offer)).toBe(true)
  })
  it('is not sent for a draft, a product without a real discount, or an edit of an offer already online', () => {
    expect(becamePromotion(undefined, { ...offer, status: 'draft' })).toBe(false)
    expect(becamePromotion(undefined, { status: 'published', price: 10000, old_price: 10000 })).toBe(false)
    expect(becamePromotion(offer, { ...offer, price: 7000 })).toBe(false)
  })
  it('announces only the real name, price and discount of the product', () => {
    const message = promotionPushMessage({ id: 'p', name: 'Robe wax', price: 8000, old_price: 10000 })
    expect(message.heading).toBe('Nouvelle promotion : −20 %')
    expect(message.content.replace(/\s/g, ' ')).toBe('Robe wax à 8 000 FCFA au lieu de 10 000 FCFA.')
  })
})
