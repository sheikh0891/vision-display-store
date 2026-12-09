import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BadgePercent, Package, Store, Tag, Truck } from 'lucide-react'
import { Button } from './ui/button'
import { ProductCard } from './marketplace'
import { PromotionAlertSignup } from './promotion-alerts'
import { useMarket } from '@/lib/market-context'
import { formatMoney } from '@/lib/catalog'
import { promotionCategories, promotionOffers, type PromotionSort } from '@/lib/promotions'
import shopBanner from '@/assets/boutique-banner.jpg'
import parcelBanner from '@/assets/tout-colis-hero.jpg'

/** Incline un bloc en 3D selon le pointeur, sans état React : seules deux variables CSS changent. */
function useTilt(strength: number) {
  const ref = useRef<HTMLDivElement>(null)
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const node = ref.current
    if (!node || event.pointerType === 'touch') return
    const box = node.getBoundingClientRect()
    node.style.setProperty('--tilt-y', `${(((event.clientX - box.left) / box.width) - 0.5) * strength}deg`)
    node.style.setProperty('--tilt-x', `${(0.5 - ((event.clientY - box.top) / box.height)) * strength}deg`)
  }
  const onPointerLeave = () => { ref.current?.style.setProperty('--tilt-x', '0deg'); ref.current?.style.setProperty('--tilt-y', '0deg') }
  return { ref, onPointerMove, onPointerLeave }
}

function TiltCard({ children }: { children: React.ReactNode }) {
  const tilt = useTilt(14)
  return <div className="promo-tilt" {...tilt}>{children}</div>
}

export function PromotionsPage() {
  const { products } = useMarket()
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<PromotionSort>('discount')
  const all = useMemo(() => promotionOffers(products), [products])
  const categories = useMemo(() => promotionCategories(products), [products])
  const offers = useMemo(() => promotionOffers(products, { category, sort }), [products, category, sort])
  const featured = all.slice(0, 3)
  const best = all[0]
  const stage = useTilt(18)

  return <main className="promo-page">
    <section className="promo-hero" aria-labelledby="promo-title">
      <div className="promo-hero-glow" aria-hidden="true"/>
      <div className="container-site promo-hero-grid">
        <div className="promo-hero-text">
          <p className="colis-kicker"><span/>PROMOTIONS · TOUT∞SUITE ANNONCES</p>
          <h1 id="promo-title">Les bonnes affaires.<br/><em>Tout de suite.</em></h1>
          <p className="promo-lead">Tous les prix barrés affichés par nos boutiques, réunis au même endroit. Comparez, choisissez, profitez.</p>
          <div className="colis-cta">
            <Button asChild size="lg"><a href="#offres"><BadgePercent/>Voir les offres</a></Button>
            <Link className="colis-ghost" to="/boutiques"><Store aria-hidden="true"/>Explorer les boutiques</Link>
          </div>
          <ul className="colis-proof">
            {all.length > 0 && <li><strong>{all.length}</strong> offre{all.length > 1 ? 's' : ''} en cours</li>}
            {all.length === 0 && <li><strong>0 FCFA</strong> pour créer sa boutique</li>}
            {best && <li><strong>−{best.discount} %</strong> meilleure remise</li>}
            <li><strong>FCFA</strong> prix affichés par les boutiques</li>
          </ul>
        </div>

        <div className="promo-stage" {...stage} aria-hidden={featured.length ? undefined : true}>
          <div className="promo-scene">
            <div className="promo-ring"/>
            <div className="promo-cube"><span>%</span><span>∞</span><span>%</span><span>∞</span><span>%</span><span>∞</span></div>
            {featured.map((product, index) => <Link key={product.id} to="/produit/$id" params={{ id: product.id }} className={`promo-float promo-float-${index + 1}`} aria-label={`${product.name}, ${formatMoney(product.price)} au lieu de ${formatMoney(product.oldPrice)}`}>
              {product.image ? <img src={product.image} alt="" width={512} height={512}/> : <Package aria-hidden="true"/>}
              <span className="promo-float-badge">−{product.discount} %</span>
              <span className="promo-float-info"><strong>{product.name}</strong><span>{formatMoney(product.price)} <s>{formatMoney(product.oldPrice)}</s></span></span>
            </Link>)}
          </div>
        </div>
      </div>
    </section>

    <div className="promo-ticker" aria-hidden="true"><div>{Array.from({ length: 2 }, (_, copy) => <span key={copy}>{['ACHETEZ', 'VENDEZ', 'SHOPPEZ', 'EXPÉDIEZ', 'TOUT DE SUITE', 'PRIX BARRÉS', 'BOUTIQUES DU SÉNÉGAL', 'PRIX EN FCFA'].map(word => <i key={word}>{word}<Tag/></i>)}</span>)}</div></div>

    <section className="container-site promo-offers" id="offres" aria-labelledby="offers-title">
      <div className="promo-offers-head">
        <div><p className="eyebrow">OFFRES DU MOMENT</p><h2 id="offers-title">Les promotions de nos boutiques</h2></div>
        {all.length > 0 && <label className="text-sm">Trier par<select className="form-input ml-2 inline-block w-auto" value={sort} onChange={e => setSort(e.target.value as PromotionSort)}><option value="discount">Plus forte remise</option><option value="saving">Plus grosse économie</option><option value="price">Prix le plus bas</option></select></label>}
      </div>
      {categories.length > 1 && <div className="promo-chips" role="group" aria-label="Filtrer par catégorie">{['', ...categories].map(name => <button key={name || 'all'} type="button" aria-pressed={category === name} onClick={() => setCategory(name)}>{name || 'Toutes'}</button>)}</div>}
      {offers.length > 0
        ? <div className="products-grid promo-grid">{offers.map(product => <TiltCard key={product.id}><ProductCard product={product}/></TiltCard>)}</div>
        : <div className="promo-empty"><BadgePercent aria-hidden="true"/><h3>Aucune promotion en cours</h3><p>Les boutiques n’affichent pas de prix barré pour le moment. Revenez bientôt ou parcourez tous les produits.</p><Button asChild><Link to="/boutiques">Explorer les boutiques <ArrowRight/></Link></Button></div>}
    </section>

    <PromotionAlertSignup />

    <section className="container-site promo-banners" aria-label="À découvrir">
      <Link to="/creer-boutique" className="promo-banner"><img src={shopBanner} alt="" loading="lazy" width={1600} height={900}/><span className="promo-banner-body"><span className="promo-banner-kicker">VENDEURS</span><strong>Votre boutique, 0 FCFA</strong><span>Créez-la gratuitement et affichez vos propres promotions.</span><em>Créer ma boutique <ArrowRight/></em></span></Link>
      <Link to="/tout-colis" className="promo-banner"><img src={parcelBanner} alt="" loading="lazy" width={1792} height={1008}/><span className="promo-banner-body"><span className="promo-banner-kicker">TOUT COLIS</span><strong>Expédiez vos achats</strong><span>Demandez un devis en FCFA et suivez votre colis avec sa référence.</span><em><Truck/>Demander un devis</em></span></Link>
    </section>
  </main>
}
