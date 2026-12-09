import type { Product } from './catalog'

export type PromotionSort = 'discount' | 'price' | 'saving'

/** Une promotion est un produit dont la boutique affiche réellement un prix barré supérieur au prix actuel. */
export const isPromotion = (product: Product) => product.discount > 0 && product.oldPrice > product.price

/** Offres réelles uniquement, filtrées par catégorie puis triées ; rien n'est inventé. */
export function promotionOffers(products: Product[], options: { category?: string; sort?: PromotionSort } = {}) {
  const sort = options.sort ?? 'discount'
  return products
    .filter(isPromotion)
    .filter(product => !options.category || product.category === options.category)
    .sort((a, b) => sort === 'price' ? a.price - b.price : sort === 'saving' ? (b.oldPrice - b.price) - (a.oldPrice - a.price) : b.discount - a.discount)
}

export const promotionCategories = (products: Product[]) => [...new Set(products.filter(isPromotion).map(product => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'))
