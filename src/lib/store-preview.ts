import type { SellerProduct, SellerStore } from './d1-products-schema'

/** Only owner-read stores can select products, including private drafts. */
export function storePreviewProducts(store: SellerStore | undefined, products: SellerProduct[]) {
  if (!store) return []
  return products.filter(product => product.store_id === store.id && product.status !== 'archived')
}