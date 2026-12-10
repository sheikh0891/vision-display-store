import type { ReactNode } from 'react'
import { Package, Store } from 'lucide-react'
import type { PreviewSnapshot } from '@/lib/store-preview'
import { productImageUrl } from '@/lib/api-client'
import { formatMoney, priceLabel } from '@/lib/catalog'

const statusLabel = { pending: 'En attente de validation', active: 'Boutique validée', rejected: 'Demande refusée', suspended: 'Boutique suspendue' } as const

export function StorePreviewContent({ snapshot, productsTitle, empty }: { snapshot: PreviewSnapshot; productsTitle: string; empty: ReactNode }) {
  const { store, products } = snapshot
  return <>
    <section className="mb-10 border-y border-border py-7" aria-label="Boutique en aperçu"><div className="flex items-center gap-4">{store.logo_url ? <img src={productImageUrl(store.logo_url)} alt="" className="size-16 shrink-0 rounded-md object-contain"/> : <Store className="size-12 shrink-0 text-primary"/>}<div className="min-w-0"><h2 className="break-words text-3xl">{store.name}</h2><p className="mt-2 text-sm text-muted-foreground">{statusLabel[store.status]}</p></div></div>{store.description && <p className="mt-5 max-w-3xl whitespace-pre-wrap break-words text-muted-foreground">{store.description}</p>}</section>
    <section aria-labelledby="preview-products-title"><h2 id="preview-products-title" className="mb-5 text-2xl">{productsTitle} · {products.length}</h2>{products.length ? <div className="grid grid-cols-1 gap-5 min-[360px]:grid-cols-2 lg:grid-cols-3">{products.map(product => {
      const image = productImageUrl(product.images?.[0] || product.image, product.images?.[0] ? null : product.image_key)
      return <article key={product.id} className="min-w-0 overflow-hidden rounded-md border border-border bg-card"><div className="flex aspect-square items-center justify-center bg-muted">{image ? <img src={image} alt={product.name} className="size-full object-contain"/> : <Package className="size-10 text-muted-foreground"/>}</div><div className="p-4"><p className="mb-2 text-xs font-medium text-muted-foreground">{product.status === 'draft' ? 'Brouillon · non publié' : 'Statut produit : publié'}</p><h3 className="break-words text-lg">{product.name}</h3><div className="mt-3 flex flex-wrap items-baseline gap-2"><strong>{priceLabel(product.price)}</strong>{product.old_price != null && product.old_price > product.price && <del className="text-sm text-muted-foreground">{formatMoney(product.old_price)}</del>}</div>{product.description && <p className="mt-3 line-clamp-3 break-words text-sm text-muted-foreground">{product.description}</p>}</div></article>
    })}</div> : empty}</section>
  </>
}
