import { useSwipe } from '@/lib/use-swipe'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { ArrowRight, Check, ChevronDown, CircleHelp, Heart, MapPin, Package, Search, ShoppingCart, Star, Store, UserRound, X, Plus, Minus, Trash2, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { formatMoney, priceLabel, cartTotals, type CartItem, type Product, type Shop } from '@/lib/catalog'
import { accountLines, addItem, cartCount, cartKey, cartSyncedKey, clampQuantity, localOffer, mergeAccountCart, mergeCarts, missingOffer, offerMessage, readCart, reconcileCart, resolveOffer, writeCart } from '@/lib/cart'
import { readAccountCart, saveAccountCart, verifyCartItems } from '@/lib/cart.functions'

import { useD1Catalog } from '@/lib/d1-catalog'
import { useQuery } from '@tanstack/react-query'
import { readProductImages } from '@/lib/d1-products.functions'
import { productImageUrl } from '@/lib/api-client'
import { useD1Favorites } from '@/hooks/use-d1-favorites'
import { useSavedProducts } from '@/lib/saved-products'
import { StoreApprovalNotice } from '@/components/store-approval-notice'
import { PromotionAlertNotice } from '@/components/promotion-alerts'

import { MarketContext, useMarket } from '@/lib/market-context'
export function Brand() { return <span className="brand"><span className="brand-main">TOUT<span className="brand-infinity">∞</span>SUITE</span><span className="brand-sub">ANNONCES</span></span> }
export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const d1 = useD1Catalog()
  const saved = useSavedProducts()
  const products = [...d1.products, ...saved]
  const shops = d1.shops
  const [cart, setCart] = useState<CartItem[]>([])
  // Storage key of the cart currently shown; null until the saved cart has been read on this device.
  const [cartOwner, setCartOwner] = useState<string | null>(null)
  const cartRef = useRef<CartItem[]>([])
  const hydrated = useRef(false)
  cartRef.current = cart
  const favoriteState = useD1Favorites()
  const favorites = favoriteState.items.flatMap(f => f.product_id ? [f.product_id] : [])
  const [selected, setSelected] = useState<Product | null>(null)
  const [message, setMessage] = useState('')
  const userId = favoriteState.user?.id
  const verify = async (items: CartItem[]) => {
    const ids = [...new Set(items.filter(item => item.storeId).map(item => item.id))].slice(0, 50)
    if (!ids.length) return
    try {
      const r = await verifyCartItems({ data: { ids } })
      if (r.error) return
      const next = reconcileCart(cartRef.current, r.offers)
      if (!next.removed && !next.adjusted) return
      setCart(next.cart)
      setMessage(next.removed ? 'Votre panier a été mis à jour : un article n’est plus disponible.' : 'Votre panier a été mis à jour selon le stock et les prix actuels.')
    } catch { /* The saved cart stays as it is; every add is verified again. */ }
  }
  const [cartSync, setCartSync] = useState<'guest' | 'device' | 'account'>('guest')
  const ownerRef = useRef<string | null>(null)
  // Account lines as last confirmed by D1; a different cart means this device has changes to send.
  const lastSynced = useRef<string | null>(null)
  const snapshot = (items: CartItem[]) => JSON.stringify(accountLines(items))
  /** Reads the account cart from D1 and adds what this device still has to upload. */
  const pull = async (uid: string, upload: CartItem[]) => {
    const before = snapshot(cartRef.current)
    let remote
    try { remote = await readAccountCart() } catch { return }
    if (ownerRef.current !== cartKey(uid)) return
    if (remote.state !== 'ok') { setCartSync('device'); void verify(cartRef.current); return }
    // Anything changed on this device while D1 was answering is kept and sent.
    const pending = snapshot(cartRef.current) === before ? upload : mergeCarts(upload, cartRef.current)
    const next = mergeAccountCart(remote.items, cartRef.current, pending)
    lastSynced.current = snapshot(remote.items)
    try { localStorage.setItem(cartSyncedKey(uid), '1') } catch { /* The next visit simply merges again. */ }
    cartRef.current = next
    setCart(next)
    setCartSync('account')
  }
  useEffect(() => {
    if (favoriteState.loading) return
    const key = cartKey(userId)
    let upload: CartItem[] = []
    if (userId) {
      upload = readCart(cartKey())
      if (upload.length) writeCart(cartKey(), [])
    }
    // Items added while the account was still loading must not be lost by the first read.
    if (!hydrated.current) { upload = mergeCarts(upload, cartRef.current); hydrated.current = true }
    const saved = mergeCarts(readCart(key), upload)
    cartRef.current = saved
    ownerRef.current = key
    lastSynced.current = null
    setCart(saved)
    setCartOwner(key)
    setCartSync(userId ? 'device' : 'guest')
    if (!userId) { void verify(saved); return }
    let firstSync = true
    try { firstSync = !localStorage.getItem(cartSyncedKey(userId)) } catch { /* Treated as a first sync. */ }
    // First sync of this device: its saved cart joins the account. Afterwards the account cart is the truth.
    void pull(userId, firstSync ? saved : upload)
  }, [favoriteState.loading, userId])
  useEffect(() => { if (cartOwner) writeCart(cartOwner, cart) }, [cart, cartOwner])
  useEffect(() => {
    if (cartSync !== 'account' || !userId || cartOwner !== cartKey(userId)) return
    const sent = snapshot(cart)
    if (sent === lastSynced.current) return
    const timer = setTimeout(() => {
      void saveAccountCart({ data: { items: accountLines(cart) } })
        .then(r => { if (r.state === 'ok') lastSynced.current = sent; else if (ownerRef.current === cartKey(userId)) setMessage('Votre panier n’a pas pu être enregistré dans votre compte. Il reste sur cet appareil.') })
        .catch(() => undefined)
    }, 400)
    return () => clearTimeout(timer)
  }, [cart, cartOwner, cartSync, userId])
  /** Brings the cart up to date: from the account when it is synced and nothing is waiting to be sent, otherwise by re-checking stock. */
  const verifyCart = async () => {
    if (cartSync === 'account' && userId) { if (snapshot(cartRef.current) === lastSynced.current) await pull(userId, []) }
    else await verify(cartRef.current)
  }
  const verifyCartRef = useRef(verifyCart)
  verifyCartRef.current = verifyCart
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void verifyCartRef.current() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])
  const add = async (product: Product, quantity = 1, variantId = '') => {
    let offer = localOffer(product)
    if (product.storeId) {
      try {
        const r = await verifyCartItems({ data: { ids: [product.id] } })
        if (r.error) { setMessage(r.error); return false }
        offer = r.offers[0] ?? missingOffer(product.id)
      } catch { setMessage('Le stock n’a pas pu être vérifié. Réessayez dans un instant.'); return false }
    }
    const checked = resolveOffer(offer, variantId)
    if (checked.status !== 'ok') { setMessage(offerMessage(checked.status, product.name)); return false }
    const result = addItem(cartRef.current, { id: product.id, quantity, size: checked.size, color: checked.color, variantId: variantId || undefined, storeId: offer.storeId || undefined, price: checked.price, stock: checked.stock }, checked.stock)
    if (!result.added) { setMessage(`Vous avez déjà tout le stock disponible de ${product.name} dans votre panier (${checked.stock}).`); return false }
    cartRef.current = result.cart
    setCart(result.cart)
    setMessage(result.added < quantity ? `${product.name} : seulement ${result.added} ajouté, stock limité à ${checked.stock}.` : `${product.name} ajouté au panier`)
    return true
  }
  return <MarketContext.Provider value={{ favoriteState, products, shops, cart, favorites, add, toggle: id => { if (!d1.products.some(p => p.id === id)) { setMessage('Les favoris D1 sont disponibles uniquement pour les produits enregistrés dans D1.'); return } void favoriteState.toggle(id) }, verifyCart, cartSync, update: (index, quantity) => setCart(current => current.map((item, i) => i === index ? { ...item, quantity: clampQuantity(quantity, item.stock ?? products.find(p => p.id === item.id)?.stock ?? 1) } : item)), remove: index => setCart(current => current.filter((_, i) => i !== index)), openProduct: setSelected, notify: setMessage }}>
    <Header /><StoreApprovalNotice userId={favoriteState.user?.id} /><PromotionAlertNotice />{favoriteState.error && <div role="alert" className="container-site notice my-3">{favoriteState.error}</div>}{children}<Footer />
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open) setSelected(null) }}><DialogContent className="max-w-3xl"><DialogTitle>{selected?.name}</DialogTitle><DialogDescription>Collection {selected?.store} · Dakar</DialogDescription>{selected && <ProductDetail product={selected} onAdded={() => setSelected(null)} />}</DialogContent></Dialog>
    {message && <div role="status" className="fixed bottom-5 left-1/2 z-50 flex max-w-[calc(100%-28px)] -translate-x-1/2 items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-sm shadow-lg"><Check className="size-4 shrink-0 text-success"/><span>{message}</span><Button variant="ghost" size="icon" aria-label="Fermer la notification" onClick={() => setMessage('')}><X/></Button></div>}
  </MarketContext.Provider>
}
const nav = [['Accueil','/'],['Annonces','/annonces'],['Boutiques','/boutiques'],['Tout Colis','/tout-colis'],['Catégories','/categories'],['Promotions','/promotions'],['Fiche produit IA','/fiche-produit-ia'],['Contact','/contact']] as const
export function Header() {
  const { cart } = useMarket()
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const pathname = useRouterState({ select: state => state.location.pathname })
  return <header className="bg-ink text-inverse"><div className="container-site header-top">
    <Link to="/" aria-label="TOUT∞SUITE ANNONCES — Accueil"><Brand/></Link>
    <form className="header-search" onSubmit={e => { e.preventDefault(); navigate({ to: '/boutiques', search: { q: search } }) }}><input aria-label="Recherche globale" placeholder="Rechercher des produits, boutiques, annonces..." value={search} onChange={e => setSearch(e.target.value)}/><select aria-label="Catégorie de recherche" onChange={e => setSearch(e.target.value)}><option value="">Toutes les catégories</option><option>Mode</option><option>Beauté</option><option>Électronique</option></select><Button type="submit" size="icon" className="h-full rounded-none" aria-label="Rechercher"><Search/></Button></form>
    <div className="header-actions"><Link to="/boutiques" className="header-action optional-action"><Store className="text-primary"/><span>Boutiques</span></Link><Link to="/tout-colis" className="header-action optional-action"><Package/><span>Tout Colis</span></Link><Link to="/aide" className="header-action optional-action"><CircleHelp/><span>Aide</span></Link><Button variant="header" size="icon" asChild><Link to="/favoris" aria-label="Mes favoris"><Heart/></Link></Button><Button variant="header" size="icon" className="relative" asChild><Link to="/panier" aria-label={`Mon panier, ${cartCount(cart)} articles`}><ShoppingCart/><span className="cart-count">{cartCount(cart)}</span></Link></Button><Link to="/mon-compte" className="flex shrink-0 items-center gap-2 text-xs"><span className="avatar"><UserRound className="size-4"/></span><span className="hidden xl:inline">Mon compte</span><ChevronDown className="hidden size-3 xl:inline"/></Link></div>
  </div><div className="nav-row"><div className="container-site nav-inner"><nav className="nav-links" aria-label="Navigation principale">{nav.map(([label,to]) => <Link key={to} to={to} className={`nav-link ${pathname === to || (to === '/boutiques' && pathname === '/') ? 'active' : ''}`}>{label}{label === 'Catégories' && <ChevronDown className="ml-1 size-3"/>}</Link>)}</nav><Button size="sm" className="create-shop-nav" asChild><Link to="/creer-boutique"><Plus className="size-3"/>Créer ma boutique</Link></Button></div></div></header>
}
export function Journey({ current = 0 }: { current?: number }) { const { shops, products } = useMarket(); const steps = [{label:'Découvrir les boutiques',to:'/boutiques'},shops[0] ? {label:'Visiter une boutique',to:'/boutique/$id',params:{id:shops[0].id}} : {label:'Visiter une boutique',to:'/boutiques'},products[0] ? {label:'Choisir un produit',to:'/produit/$id',params:{id:products[0].id}} : {label:'Choisir un produit',to:'/boutiques'},{label:'Mon panier',to:'/panier'},{label:'Paiement',to:'/paiement'},{label:'Suivi de commande',to:'/suivi'}] as const; return <div className="container-site journey">{steps.map(({label,...link},i) => <Link {...link} key={label} className={`journey-step ${current === i ? 'current' : ''}`}><span className="journey-number">{i+1}</span>{label}</Link>)}</div> }
export function Footer() { return <footer className="footer"><div className="container-site footer-inner"><div><Link to="/"><Brand/></Link><div className="footer-slogan">ACHETEZ. VENDEZ. SHOPPEZ. EXPÉDIEZ. TOUT DE SUITE.</div></div><nav className="footer-links">{([['Annonces','/annonces'],['Boutiques','/boutiques'],['Tout Colis','/tout-colis'],['Paiements','/paiement'],['Livraison','/suivi'],['Contact','/contact'],['Centre d’aide','/aide'],['Conditions générales','/conditions'],['Politique de confidentialité','/conditions']] as const).map(([name,to]) => <Link key={name} to={to}>{name}</Link>)}</nav></div><div className="container-site footer-bottom"><span>© 2026 TOUT∞SUITE ANNONCES. Tous droits réservés.</span><span>Dakar, Sénégal · Prix en FCFA</span><Link to="/conditions">Conditions générales & confidentialité</Link></div></footer> }
export function ShopCard({ shop }: { shop: Shop }) { return <Link to="/boutique/$id" params={{ id: shop.id }} className="shop-card"><div className="shop-image">{shop.image ? <img src={shop.image} alt={shop.name} width={512} height={512} loading="lazy"/> : <Store className="m-auto size-16 text-muted-foreground"/>}</div><div className="shop-info"><h3>{shop.name}{shop.rating !== '—' && <ShieldCheck className="ml-1 inline size-3.5 text-success"/>}</h3><p>{shop.category}</p><div className="shop-meta"><span className="flex items-center gap-1"><MapPin/>Dakar</span><span className="flex items-center gap-1"><Star className="fill-primary text-primary"/>{shop.rating} <span className="text-muted-foreground">({shop.count})</span></span></div><span className="shop-link">Visiter la boutique <ArrowRight className="size-3"/></span></div></Link> }
export function ProductCard({ product, showDescription = false }: { product: Product; showDescription?: boolean }) { const { favoriteState,favorites,toggle,add } = useMarket(); return <article className="product-card"><Link to="/produit/$id" params={{ id: product.id }} className="product-image">{product.image ? <img src={product.image} alt={product.name} loading="lazy" width={512} height={512}/> : <Package className="m-auto size-16 text-muted-foreground"/>}</Link>{product.discount > 0 && <span className="product-discount">−{product.discount} %</span>}<Button variant="ghost" size="icon" className="product-favorite" aria-label={`Favori : ${product.name}`} disabled={favoriteState.busy || favoriteState.loading} aria-pressed={favorites.includes(product.id)} onClick={() => toggle(product.id)}><Heart className={favorites.includes(product.id) ? 'fill-destructive text-destructive' : ''}/></Button><div className="product-info"><div className="product-store">{product.store}</div><h3><Link to="/produit/$id" params={{ id: product.id }}>{product.name}</Link></h3><div><span className="price">{priceLabel(product.price)}</span>{product.oldPrice > 0 && <span className="old-price">{formatMoney(product.oldPrice)}</span>}</div>{showDescription && product.description && <p className="my-3 whitespace-pre-wrap text-sm text-muted-foreground">{product.description}</p>}<div className="product-bottom"><span className="product-rating"><Star/>{product.rating} <span className="text-muted-foreground">· {product.stock > 0 ? 'En stock' : 'Rupture de stock'}</span></span><Button variant="dark" size="icon" className="size-7 rounded" aria-label={`Ajouter ${product.name} au panier`} disabled={product.stock < 1 || product.price < 1} onClick={() => void add(product)}><ShoppingCart className="size-3.5"/></Button></div></div></article> }
/** Galerie publique : photo principale (position 0) puis les autres, dans l'ordre. */
export function ProductGallery({ product }: { product: Product }) {
  const isD1 = /^[A-Za-z0-9_-]{1,64}$/.test(product.id) 
  const remote = useQuery({ queryKey: ['product-images', product.id], queryFn: () => readProductImages({ data: { id: product.id } }), enabled: isD1, staleTime: 60000 })
  const remoteImages = (remote.data?.images ?? []).map(src => productImageUrl(src))
  const gallery = remoteImages.length > (product.images?.length ?? 0) ? remoteImages : product.images?.length ? product.images : [product.image]
  const [active, setActive] = useState(0)
  const current = gallery[Math.min(active, gallery.length - 1)] ?? product.image
  const swipe = useSwipe(() => setActive(i => (i - 1 + gallery.length) % gallery.length), () => setActive(i => (i + 1) % gallery.length))
  return <div><img {...swipe} className="detail-image" src={current} alt={product.name} width={512} height={512}/>{gallery.length > 1 && <div className="mt-3 flex flex-wrap gap-2" aria-label="Photos du produit">{gallery.map((src, index) => <button key={`${src}-${index}`} type="button" onClick={() => setActive(index)} aria-label={`Photo ${index + 1} sur ${gallery.length}`} aria-pressed={index === active} className={`size-16 overflow-hidden rounded-md border-2 ${index === active ? 'border-primary' : 'border-border'}`}><img src={src} alt="" className="size-full object-cover"/></button>)}</div>}</div>
}
export function ProductDetail({ product, onAdded }: { product: Product; onAdded?: () => void }) {
  const { favoriteState, add, toggle, favorites } = useMarket()
  // Live price, stock and variants from D1; the catalog copy is only shown while this loads.
  const live = useQuery({ queryKey: ['d1-product-offer', product.id], queryFn: () => verifyCartItems({ data: { ids: [product.id] } }), enabled: Boolean(product.storeId), staleTime: 15_000 })
  const offer = live.data?.offers[0] ?? localOffer(product)
  const [variantId, setVariantId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const checked = resolveOffer(offer, variantId)
  const stock = checked.stock
  const wanted = Math.min(quantity, Math.max(1, stock))
  const blocked = checked.status !== 'ok'
  const availability = checked.status === 'ok' ? `En stock · ${stock} disponible${stock > 1 ? 's' : ''}`
    : checked.status === 'out-of-stock' ? 'Rupture de stock'
    : checked.status === 'no-price' ? 'Prix non renseigné par le vendeur : achat impossible pour le moment'
    : checked.status === 'choose-variant' ? 'Choisissez un modèle pour voir son prix et son stock'
    : 'Ce produit n’est plus disponible'
  return <div className="detail-grid"><ProductGallery product={product}/><div>
    <p className="mb-3 flex items-center gap-1 text-xs"><Star className="size-3 fill-primary text-primary"/>{product.rating} · {product.store}</p>
    <div className="mb-4"><span className="price text-xl">{priceLabel(checked.price || offer.price)}</span>{product.oldPrice > (checked.price || offer.price) && offer.price > 0 && <span className="old-price">{formatMoney(product.oldPrice)}</span>}</div>
    <p className="mb-5 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{product.description || `${product.name}, sélection de la boutique ${product.store}.`}</p>
    {offer.variants.length > 0 && <><div className="choice-label">Modèle</div><div className="choice-row flex-wrap">{offer.variants.map(v => { const label = [v.size, v.color].filter(Boolean).join(' · ') || 'Standard'; return <Button size="sm" variant={v.id === variantId ? 'default' : 'outline'} key={v.id} aria-pressed={v.id === variantId} disabled={v.stock < 1} onClick={() => { setVariantId(v.id); setQuantity(1) }}>{label}{v.stock < 1 ? ' — épuisé' : ''}</Button> })}</div></>}
    <div className="choice-label mb-2">Quantité</div>
    <div className="quantity mb-5"><Button variant="ghost" size="icon" aria-label="Réduire la quantité" disabled={wanted <= 1} onClick={() => setQuantity(Math.max(1, wanted - 1))}><Minus/></Button><span aria-live="polite">{wanted}</span><Button variant="ghost" size="icon" aria-label="Augmenter la quantité" disabled={blocked || wanted >= stock} onClick={() => setQuantity(Math.min(stock, wanted + 1))}><Plus/></Button></div>
    <Button className="w-full" disabled={blocked || busy} onClick={async () => { setBusy(true); try { if (await add(product, wanted, variantId)) { setQuantity(1); onAdded?.() } await live.refetch() } finally { setBusy(false) } }}><ShoppingCart/>{busy ? 'Vérification du stock…' : 'Ajouter au panier'}</Button>
    <Button variant="outline" className="mt-2 w-full" disabled={favoriteState.busy || favoriteState.loading} onClick={() => toggle(product.id)}><Heart className={favorites.includes(product.id) ? 'fill-destructive text-destructive' : ''}/>{favorites.includes(product.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}</Button>
    <p role="status" className={`mt-4 flex items-center gap-1 text-xs ${blocked ? 'text-destructive' : 'text-success'}`}>{!blocked && <Check className="size-3"/>}{availability}</p>
    <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Package className="size-3"/>Livraison Dakar : 2 000 FCFA</p>
  </div></div>
}
export function CartView() { const { cart,update,remove,products,verifyCart,cartSync } = useMarket(); useEffect(() => { void verifyCart() }, [cartSync]); const totals = cartTotals(cart,products); return cart.length ? <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_320px]"><div>{cart.map((item,index) => { const product = products.find(p => p.id === item.id); if (!product) return null; return <div className="cart-row" key={`${item.id}-${index}`}>{product.image ? <img src={product.image} alt={product.name}/> : <Package aria-hidden className="size-16 text-muted-foreground"/>}<div><Link to="/produit/$id" params={{ id: product.id }} className="text-sm font-semibold">{product.name}</Link><p className="my-1 text-xs text-muted-foreground">{[product.store, item.size, item.color].filter(Boolean).join(' · ')}</p><span className="price">{formatMoney(item.price ?? product.price)}</span><div className="quantity mt-2"><Button variant="ghost" size="icon" className="size-7" aria-label={`Réduire ${product.name}`} disabled={item.quantity === 1} onClick={() => update(index,item.quantity-1)}><Minus/></Button><span>{item.quantity}</span><Button variant="ghost" size="icon" className="size-7" aria-label={`Augmenter ${product.name}`} disabled={item.quantity >= (item.stock ?? product.stock)} onClick={() => update(index,item.quantity+1)}><Plus/></Button></div></div><div className="text-right"><Button size="icon" variant="ghost" aria-label={`Supprimer ${product.name}`} onClick={() => remove(index)}><Trash2 className="text-muted-foreground"/></Button><p className="mt-3 text-sm font-semibold">{formatMoney((item.price ?? product.price)*item.quantity)}</p></div></div>})}<p role="status" className="mt-5 text-xs text-muted-foreground">{cartSync === 'account' ? 'Panier enregistré dans votre compte : vous le retrouvez sur vos autres appareils.' : cartSync === 'device' ? 'Panier enregistré sur cet appareil.' : <>Panier enregistré sur cet appareil. <Link to="/mon-compte" className="underline">Connectez-vous</Link> pour le retrouver sur vos autres appareils.</>}</p><Button variant="outline" className="mt-6" asChild><Link to="/boutiques">Continuer mes achats</Link></Button></div><aside className="border-l-0 border-border md:border-l md:pl-7"><h2 className="mb-5 text-2xl">Résumé du panier</h2><div className="total-row"><span>Sous-total</span><span>{formatMoney(totals.subtotal)}</span></div><div className="total-row text-muted-foreground"><span>Livraison Dakar</span><span>{formatMoney(totals.delivery)}</span></div><div className="total-row mt-3 border-t border-border pt-4 font-bold"><span>Total</span><span data-testid="cart-total">{formatMoney(totals.total)}</span></div><Button className="mt-5 w-full" asChild><Link to="/paiement">Passer la commande <ArrowRight/></Link></Button><p className="mt-3 text-xs text-muted-foreground">Stock et prix vérifiés auprès des boutiques. Le paiement en ligne n’est pas encore disponible : aucun montant ne sera prélevé.</p></aside></div> : <div className="empty-state"><ShoppingCart className="mx-auto mb-5 size-12"/><h2 className="mb-2 text-2xl text-foreground">Votre panier est vide</h2><p className="mb-5 text-sm">Découvrez les sélections de nos boutiques.</p><Button asChild><Link to="/boutiques">Découvrir les produits <ArrowRight/></Link></Button></div> }