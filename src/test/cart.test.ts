import { describe, expect, it } from 'vitest'
import { addItem, cartCount, clampQuantity, mergeCarts, parseCart, reconcileCart, resolveOffer, type Offer } from '@/lib/cart'
import { cartTotals } from '@/lib/catalog'
import { productInput } from '@/lib/d1-products-schema'

const offer = (over: Partial<Offer> = {}): Offer => ({ id: 'p1', found: true, storeId: 's1', price: 4888, stock: 2, variants: [], ...over })
const line = (over = {}) => ({ id: 'p1', quantity: 1, size: '', color: '', storeId: 's1', price: 4888, stock: 2, ...over })

describe('panier', () => {
  it('ajoute un produit disponible avec son prix et sa boutique', () => {
    const r = addItem([], line(), 2)
    expect(r.added).toBe(1)
    expect(r.cart).toEqual([line()])
    expect(cartCount(r.cart)).toBe(1)
  })
  it('ne dépasse jamais le stock disponible', () => {
    const r = addItem([line({ quantity: 2 })], line({ quantity: 3 }), 2)
    expect(r.added).toBe(0)
    expect(r.cart[0]?.quantity).toBe(2)
    expect(clampQuantity(9, 2)).toBe(2)
    expect(clampQuantity(0, 2)).toBe(1)
  })
  it('refuse un produit en rupture de stock', () => {
    expect(resolveOffer(offer({ stock: 0 })).status).toBe('out-of-stock')
  })
  it('refuse un produit sans prix valide (0 FCFA)', () => {
    expect(resolveOffer(offer({ price: 0 })).status).toBe('no-price')
  })
  it('refuse un produit retiré de la vente', () => {
    expect(resolveOffer(offer({ found: false })).status).toBe('missing')
  })
  it('utilise le prix et le stock de la variante choisie', () => {
    const o = offer({ variants: [
      { id: 'v1', size: 'M', color: 'Noir', price: 6000, stock: 0 },
      { id: 'v2', size: 'L', color: 'Noir', price: null, stock: 5 },
    ] })
    expect(resolveOffer(o).status).toBe('choose-variant')
    expect(resolveOffer(o, 'v1').status).toBe('out-of-stock')
    expect(resolveOffer(o, 'v2')).toEqual({ status: 'ok', price: 4888, stock: 5, size: 'L', color: 'Noir' })
    expect(resolveOffer(o, 'inconnue').status).toBe('missing')
  })
  it('revérifie un panier enregistré : retire l’indisponible, corrige prix et quantité', () => {
    const cart = [line({ quantity: 2 }), line({ id: 'p2', quantity: 1 })]
    const r = reconcileCart(cart, [offer({ price: 5000, stock: 1 }), offer({ id: 'p2', stock: 0 })])
    expect(r).toEqual({ cart: [line({ quantity: 1, price: 5000, stock: 1 })], removed: 1, adjusted: 1 })
  })
  it('calcule le total avec le prix vérifié de la ligne', () => {
    expect(cartTotals([line({ quantity: 2, price: 6000 })], [])).toEqual({ subtotal: 12000, delivery: 2000, total: 14000 })
  })
  it('retrouve le panier enregistré et ignore un contenu endommagé', () => {
    expect(parseCart(JSON.stringify([line()]))).toEqual([line()])
    expect(parseCart('{oops')).toEqual([])
    expect(parseCart(JSON.stringify([{ id: 'p1', quantity: -3 }]))).toEqual([])
  })
  it('réunit le panier visiteur et celui du compte sans dépasser le stock', () => {
    expect(mergeCarts([line({ quantity: 2 })], [line({ quantity: 2 }), line({ id: 'p3' })]).map(l => [l.id, l.quantity])).toEqual([['p1', 2], ['p3', 1]])
  })
})

describe('publication d’un produit', () => {
  const product = { store_id: 's1', category_id: null, name: 'Câble', description: '', price: 0, old_price: null, stock: 0, status: 'published', images: [] }
  it('est refusée sans prix supérieur à 0 FCFA', () => {
    expect(productInput.safeParse(product).success).toBe(false)
    expect(productInput.safeParse({ ...product, price: 4888 }).success).toBe(true)
  })
  it('un brouillon peut rester sans prix', () => {
    expect(productInput.safeParse({ ...product, status: 'draft' }).success).toBe(true)
  })
})

describe('promotion', () => {
  it('un prix à 0 FCFA avec un ancien prix n’est jamais une promotion', async () => {
    const { isLivePromotion } = await import('@/lib/promotions')
    expect(isLivePromotion({ status: 'published', price: 0, old_price: 5000 })).toBe(false)
    expect(isLivePromotion({ status: 'published', price: 4000, old_price: 5000 })).toBe(true)
  })
})

describe('panier du compte sur plusieurs appareils', () => {
  it('un article supprimé sur un autre appareil ne revient pas depuis la copie locale', async () => {
    const { mergeAccountCart } = await import('@/lib/cart')
    expect(mergeAccountCart([line({ id: 'p2' })], [line(), line({ id: 'p2' })], []).map(l => l.id)).toEqual(['p2'])
  })
  it('le panier visiteur rejoint celui du compte à la connexion', async () => {
    const { mergeAccountCart } = await import('@/lib/cart')
    expect(mergeAccountCart([line({ id: 'p2' })], [], [line()]).map(l => l.id)).toEqual(['p2', 'p1'])
  })
  it('n’envoie au compte ni prix ni stock, seulement produit, variante et quantité', async () => {
    const { accountLines } = await import('@/lib/cart')
    expect(accountLines([line({ quantity: 2, variantId: 'v1' }), { id: 'local', quantity: 1, size: '', color: '' }])).toEqual([{ product_id: 'p1', variant_id: 'v1', quantity: 2 }])
  })
})
