import type { SellerStore } from './d1-products-schema'
import type { Product, Shop } from './catalog'
import { entrepreneurGallery } from './entrepreneur-gallery'

/** Progression vérifiée : demande privée, validation, produits publics, galerie réellement visible. */
export function storeLaunchProgress(store: SellerStore | undefined, shops: Shop[], products: Product[]) {
  const publicStore = Boolean(store && store.status === 'active' && shops.some(shop => shop.id === store.id))
  const ownProducts = publicStore && store ? products.filter(product => product.storeId === store.id) : []
  const inGallery = Boolean(store && publicStore && entrepreneurGallery(shops, products).some(entry => entry.shop.id === store.id))
  return { requested: Boolean(store), publicStore, productCount: ownProducts.length, inGallery }
}
