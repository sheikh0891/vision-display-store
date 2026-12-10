import type { Product } from './catalog'

export type PromotionSort = 'discount' | 'price' | 'saving'

/** Une promotion est un produit dont la boutique affiche réellement un prix barré supérieur au prix actuel. */
export const isPromotion = (product: Product) => product.price > 0 && product.discount > 0 && product.oldPrice > product.price

/** Offres réelles uniquement, filtrées par catégorie puis triées ; rien n'est inventé. */
export function promotionOffers(products: Product[], options: { category?: string; sort?: PromotionSort } = {}) {
  const sort = options.sort ?? 'discount'
  return products
    .filter(isPromotion)
    .filter(product => !options.category || product.category === options.category)
    .sort((a, b) => sort === 'price' ? a.price - b.price : sort === 'saving' ? (b.oldPrice - b.price) - (a.oldPrice - a.price) : b.discount - a.discount)
}

export const promotionCategories = (products: Product[]) => [...new Set(products.filter(isPromotion).map(product => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'))

type SavedOffer = { status: string; price: number; old_price?: number | null | undefined }
/** Une offre est en ligne quand le produit est publié avec un prix barré supérieur au prix actuel. */
export const isLivePromotion = (product: SavedOffer | undefined) => Boolean(product && product.status === 'published' && product.price > 0 && (product.old_price ?? 0) > product.price)
/** Une alerte ne part que lorsqu'un produit devient une promotion, jamais pour une simple modification d'une offre déjà en ligne. */
export const becamePromotion = (before: SavedOffer | undefined, after: SavedOffer | undefined) => isLivePromotion(after) && !isLivePromotion(before)
