import { z } from 'zod'
import type { CartItem, Product } from './catalog'

/** What D1 says about a product right now (price, stock and real variants). */
export type Offer = {
  id: string
  found: boolean
  storeId: string
  price: number
  stock: number
  variants: { id: string; size: string; color: string; price: number | null; stock: number }[]
}
export type OfferStatus = 'ok' | 'missing' | 'choose-variant' | 'no-price' | 'out-of-stock'

/** Offer for products that are not stored in D1 (catalog values are the only source). */
export const localOffer = (product: Product): Offer => ({
  id: product.id, found: true, storeId: product.storeId ?? '', price: product.price, stock: product.stock, variants: [],
})
export const missingOffer = (id: string): Offer => ({ id, found: false, storeId: '', price: 0, stock: 0, variants: [] })

/** Price and stock that apply to the chosen variant, and whether it can be bought. */
export function resolveOffer(offer: Offer, variantId = '') {
  const none = { price: 0, stock: 0, size: '', color: '' }
  if (!offer.found) return { status: 'missing' as OfferStatus, ...none }
  let price = offer.price, stock = offer.stock, size = '', color = ''
  if (offer.variants.length) {
    const variant = offer.variants.find(v => v.id === variantId)
    if (!variant) return { status: (variantId ? 'missing' : 'choose-variant') as OfferStatus, ...none, price }
    price = variant.price ?? offer.price; stock = variant.stock; size = variant.size; color = variant.color
  } else if (variantId) return { status: 'missing' as OfferStatus, ...none }
  const status: OfferStatus = !Number.isInteger(price) || price < 1 ? 'no-price' : !Number.isInteger(stock) || stock < 1 ? 'out-of-stock' : 'ok'
  return { status, price, stock, size, color }
}

export const offerMessage = (status: OfferStatus, name: string) =>
  status === 'missing' ? `${name} n’est plus disponible.`
  : status === 'choose-variant' ? `Choisissez un modèle de ${name} avant de l’ajouter.`
  : status === 'no-price' ? `${name} : le vendeur n’a pas encore indiqué de prix.`
  : status === 'out-of-stock' ? `${name} est en rupture de stock.`
  : `${name} ajouté au panier`

const same = (a: CartItem, b: CartItem) => a.id === b.id && (a.variantId ?? '') === (b.variantId ?? '') && a.size === b.size && a.color === b.color

/** Adds a line or raises its quantity, never above the verified stock. */
export function addItem(cart: CartItem[], item: CartItem, stock: number) {
  const existing = cart.find(line => same(line, item))
  const quantity = Math.max(0, Math.min(stock, (existing?.quantity ?? 0) + Math.max(1, item.quantity)))
  const added = quantity - (existing?.quantity ?? 0)
  if (quantity < 1) return { cart, added: 0 }
  const line = { ...item, quantity, stock }
  return { cart: existing ? cart.map(l => l === existing ? line : l) : [...cart, line], added }
}

export const clampQuantity = (quantity: number, stock: number) => Math.max(1, Math.min(Math.max(1, stock), Math.trunc(quantity) || 1))
export const cartCount = (cart: CartItem[]) => cart.reduce((sum, item) => sum + item.quantity, 0)

/** Applies fresh D1 offers to saved lines: drops what cannot be bought, updates prices, caps quantities. */
export function reconcileCart(cart: CartItem[], offers: Offer[]) {
  let removed = 0, adjusted = 0
  const next = cart.flatMap(item => {
    if (!item.storeId) return [item]
    const offer = offers.find(o => o.id === item.id)
    if (!offer) return [item]
    const r = resolveOffer(offer, item.variantId ?? '')
    if (r.status !== 'ok') { removed++; return [] }
    const quantity = clampQuantity(item.quantity, r.stock)
    if (quantity !== item.quantity || r.price !== item.price) adjusted++
    return [{ ...item, quantity, price: r.price, stock: r.stock, storeId: offer.storeId || item.storeId }]
  })
  return { cart: next, removed, adjusted }
}

export function mergeCarts(base: CartItem[], extra: CartItem[]) {
  return extra.reduce((cart, item) => addItem(cart, item, item.stock ?? item.quantity).cart, base)
}

const lineSchema = z.object({
  id: z.string().min(1).max(64), quantity: z.number().int().min(1).max(9999), size: z.string().max(60), color: z.string().max(60),
  variantId: z.string().max(64).optional(), storeId: z.string().max(64).optional(),
  price: z.number().int().nonnegative().optional(), stock: z.number().int().nonnegative().optional(),
})
/** Saved cart read back from the device; anything damaged is ignored. */
export function parseCart(raw: string | null): CartItem[] {
  if (!raw) return []
  try { const r = z.array(lineSchema).max(100).safeParse(JSON.parse(raw)); return r.success ? r.data as CartItem[] : [] } catch { return [] }
}
export const cartKey = (userId?: string | null) => `toutsuite-cart:${userId || 'visiteur'}`
export function readCart(key: string) { try { return parseCart(localStorage.getItem(key)) } catch { return [] } }
export function writeCart(key: string, cart: CartItem[]) {
  try { if (cart.length) localStorage.setItem(key, JSON.stringify(cart)); else localStorage.removeItem(key); return true } catch { return false }
}

/** Lines the account can keep in D1 (D1 products only), in the shape the Worker accepts: no price, no stock. */
export const accountLines = (cart: CartItem[]) => cart.filter(item => item.storeId).map(item => ({ product_id: item.id, variant_id: item.variantId ?? '', quantity: item.quantity }))
export const cartSyncedKey = (userId: string) => `toutsuite-cart-synced:${userId}`
/**
 * The account cart is the truth for D1 products, so a line removed on another device stays removed.
 * `upload` holds what this device still has to add (visitor cart, first sync); products outside D1 stay on the device.
 */
export function mergeAccountCart(remote: CartItem[], device: CartItem[], upload: CartItem[]) {
  return [...mergeCarts(remote, upload.filter(item => item.storeId)), ...device.filter(item => !item.storeId)]
}
