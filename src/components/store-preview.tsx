import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { Eye, Package, RefreshCw, Store } from 'lucide-react'
import { Button } from './ui/button'
import { useMarket } from '@/lib/market-context'
import { readSellerStores, readMyProducts } from '@/lib/d1-products.functions'
import type { SellerProduct, SellerStore } from '@/lib/d1-products-schema'
import { storePreviewProducts } from '@/lib/store-preview'
import { productImageUrl } from '@/lib/api-client'
import { formatMoney } from '@/lib/catalog'

export function StorePreview({ requestedId }: { requestedId: string }) {
  const { favoriteState } = useMarket()
  const getStores = useServerFn(readSellerStores)
  const getProducts = useServerFn(readMyProducts)
  const userId = favoriteState.user?.id
  const [data, setData] = useState<{ owner: string; stores: SellerStore[]; products: SellerProduct[] } | null>(null)
  const [selected, setSelected] = useState(requestedId)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => { setSelected(requestedId) }, [requestedId])
  useEffect(() => {
    let active = true
    setData(null); setError('')
    if (!userId) { setLoading(false); return }
    setLoading(true)
    void Promise.all([getStores(), getProducts()]).then(([stores, products]) => {
      if (!active) return
      if (stores.error || products.error) { setError(stores.error || products.error || 'Aperçu indisponible.'); return }
      setData({ owner: userId, stores: stores.stores, products: products.products })
    }).catch(() => { if (active) setError('Impossible de charger votre aperçu. Réessayez.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId, revision, getStores, getProducts])
  const owned = data?.owner === userId ? data : null
  const store = selected ? owned?.stores.find(item => item.id === selected) : owned?.stores[0]
  const products = storePreviewProducts(store, owned?.products ?? [])
  return <main className="container-site page-main">
    <header className="mb-6 flex items-start justify-between gap-3"><div className="min-w-0"><p className="eyebrow">ESPACE VENDEUR · APERÇU PRIVÉ</p><h1>Aperçu de ma boutique</h1></div><Button variant="outline" size="icon" aria-label="Actualiser mon aperçu" disabled={!userId || loading} onClick={() => setRevision(value => value + 1)}><RefreshCw/></Button></header>
    <p className="notice mb-6 flex items-start gap-3"><Eye className="size-5 shrink-0"/><span>Visible uniquement par vous. Cet aperçu ne publie ni votre boutique ni vos produits dans la galerie.</span></p>
    <div className="mb-6 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/mes-boutiques">Mes boutiques</Link></Button><Button asChild variant="outline"><Link to="/mes-produits">Gérer mes produits</Link></Button><Button asChild variant="outline"><Link to="/premiere-boutique">Parcours guidé</Link></Button></div>
    {favoriteState.loading || loading ? <p role="status">Chargement de votre aperçu…</p> : !userId ? <Button asChild><Link to="/mon-compte">Me connecter pour voir mon aperçu</Link></Button> : error ? <p role="alert" className="notice">{error}</p> : !owned ? null : <>
      {owned.stores.length > 0 && <label className="mb-6 block max-w-lg text-sm">Boutique à prévisualiser<select className="form-input mt-2" value={store?.id ?? ''} onChange={event => setSelected(event.target.value)}>{!store && <option value="">Sélectionner une de mes boutiques</option>}{owned.stores.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      {!store ? <div className="py-8"><h2 className="mb-3 text-2xl">{owned.stores.length ? 'Cette boutique n’est pas accessible depuis votre compte.' : 'Votre première vitrine vous attend.'}</h2><Button asChild><Link to={owned.stores.length ? '/mes-boutiques' : '/creer-boutique'}>{owned.stores.length ? 'Retrouver mes boutiques' : 'Créer ma boutique gratuitement'}</Link></Button></div> : <>
        <section className="mb-10 border-y border-border py-7" aria-label="Ma boutique en aperçu"><div className="flex items-center gap-4">{store.logo_url ? <img src={productImageUrl(store.logo_url)} alt="" className="size-16 shrink-0 rounded-md object-contain"/> : <Store className="size-12 shrink-0 text-primary"/>}<div className="min-w-0"><h2 className="break-words text-3xl">{store.name}</h2><p className="mt-2 text-sm text-muted-foreground">{store.status === 'pending' ? 'En attente de validation' : store.status === 'active' ? 'Boutique validée' : store.status === 'rejected' ? 'Demande refusée' : 'Boutique suspendue'}</p></div></div>{store.description && <p className="mt-5 max-w-3xl whitespace-pre-wrap break-words text-muted-foreground">{store.description}</p>}</section>
        <section aria-labelledby="preview-products-title"><h2 id="preview-products-title" className="mb-5 text-2xl">Mes produits · {products.length}</h2>{products.length ? <div className="grid grid-cols-1 gap-5 min-[360px]:grid-cols-2 lg:grid-cols-3">{products.map(product => {
          const image = productImageUrl(product.images?.[0] || product.image, product.images?.[0] ? null : product.image_key)
          return <article key={product.id} className="min-w-0 overflow-hidden rounded-md border border-border bg-card"><div className="flex aspect-square items-center justify-center bg-muted">{image ? <img src={image} alt={product.name} className="size-full object-contain"/> : <Package className="size-10 text-muted-foreground"/>}</div><div className="p-4"><p className="mb-2 text-xs font-medium text-muted-foreground">{product.status === 'draft' ? 'Brouillon · non publié' : 'Statut produit : publié'}</p><h3 className="break-words text-lg">{product.name}</h3><div className="mt-3 flex flex-wrap items-baseline gap-2"><strong>{formatMoney(product.price)}</strong>{product.old_price != null && product.old_price > product.price && <del className="text-sm text-muted-foreground">{formatMoney(product.old_price)}</del>}</div>{product.description && <p className="mt-3 line-clamp-3 break-words text-sm text-muted-foreground">{product.description}</p>}</div></article>
        })}</div> : <div className="border-y border-border py-8"><Package className="mb-3 size-8 text-primary"/><h3 className="mb-2 text-xl">Aucun produit à prévisualiser</h3><p className="mb-5 text-sm text-muted-foreground">Vos produits enregistrés, y compris les brouillons, apparaîtront ici.</p><Button asChild><Link to="/mes-produits">Ajouter mes produits</Link></Button></div>}</section>
      </>}
    </>}
  </main>
}