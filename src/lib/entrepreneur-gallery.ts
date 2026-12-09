import type { Product, Shop } from './catalog'

/** Galerie publique : associations par identifiant immuable uniquement, jamais par nom de boutique. */
export function entrepreneurGallery(shops: Shop[], products: Product[]) {
  return shops.map(shop => ({ shop, products: products.filter(product => product.storeId === shop.id) }))
    .filter(entry => entry.products.length > 0)
    .sort((a, b) => b.products.length - a.products.length || a.shop.name.localeCompare(b.shop.name, 'fr'))
    .slice(0, 6)
}
