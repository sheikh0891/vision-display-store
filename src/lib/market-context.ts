import { createContext, useContext } from 'react'
import type { useD1Favorites } from '@/hooks/use-d1-favorites'
import type { CartItem, Product, Shop } from './catalog'

export type MarketState = {
  favoriteState: ReturnType<typeof useD1Favorites>
  products: Product[]
  shops: Shop[]
  cart: CartItem[]
  /** Where the cart is kept: visitor's device, signed-in device only, or the account in D1 (all devices). */
  cartSync: 'guest' | 'device' | 'account'
  favorites: string[]
  /** Verifies price and stock in D1, then adds; resolves to true only when the cart changed. */
  add: (product: Product, quantity?: number, variantId?: string) => Promise<boolean>
  /** Re-checks saved lines against D1 (stock, price, availability). */
  verifyCart: () => Promise<void>
  toggle: (id: string) => void
  update: (index: number, quantity: number) => void
  remove: (index: number) => void
  openProduct: (product: Product) => void
  notify: (text: string) => void
}

// Context identity must not change when the UI module is hot-reloaded.
export const MarketContext = createContext<MarketState | null>(null)
export function useMarket() {
  const value = useContext(MarketContext)
  if (!value) throw new Error('Marketplace provider missing')
  return value
}