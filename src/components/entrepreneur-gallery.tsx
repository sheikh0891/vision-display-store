import { Link } from '@tanstack/react-router'
import { ArrowRight, Store, Package } from 'lucide-react'
import { Button } from './ui/button'
import { useMarket } from '@/lib/market-context'
import { entrepreneurGallery } from '@/lib/entrepreneur-gallery'
import { formatMoney } from '@/lib/catalog'

export function EntrepreneurGallery() {
  const { shops, products } = useMarket()
  const entries = entrepreneurGallery(shops, products)
  return <section id="galerie-entrepreneurs" className="entrepreneur-gallery" aria-labelledby="entrepreneur-gallery-title">
    <div className="container-site">
      <div className="entrepreneur-gallery-heading">
        <div><p className="eyebrow">LE SAVOIR-FAIRE EN VITRINE</p><h2 id="entrepreneur-gallery-title">Des boutiques. Des idées.<br/>Et bientôt la vôtre.</h2></div>
        <Button asChild variant="outline"><Link to="/creer-boutique">Créer ma boutique gratuitement <ArrowRight/></Link></Button>
      </div>
      {entries.length ? <div className="entrepreneur-gallery-grid">{entries.map(({ shop, products: own }) => <article key={shop.id} className="entrepreneur-shop">
        <div className="entrepreneur-shop-header">
          {shop.image ? <img src={shop.image} alt="" width={48} height={48} loading="lazy"/> : <span className="entrepreneur-shop-logo"><Store aria-hidden="true"/></span>}
          <div><h3><Link to="/boutique/$id" params={{ id: shop.id }}>{shop.name}</Link></h3><p>{own.length} produit{own.length > 1 ? 's' : ''} publié{own.length > 1 ? 's' : ''}</p></div>
        </div>
        <div className="entrepreneur-products">{own.slice(0, 3).map(product => <Link className="entrepreneur-product" key={product.id} to="/produit/$id" params={{ id: product.id }}>
          <span className="entrepreneur-product-image">{product.image ? <img src={product.image} alt={product.name} width={512} height={512} loading="lazy"/> : <Package aria-hidden="true"/>}</span>
          <span className="entrepreneur-product-name">{product.name}</span><strong>{formatMoney(product.price)}</strong>
        </Link>)}</div>
        <Button asChild variant="ghost" className="entrepreneur-shop-link"><Link to="/boutique/$id" params={{ id: shop.id }}>Découvrir la boutique <ArrowRight/></Link></Button>
      </article>)}</div> : <div className="entrepreneur-gallery-empty"><Store aria-hidden="true"/><div><h3>La prochaine vitrine pourrait être la vôtre.</h3><p>Les boutiques et leurs produits apparaîtront ici dès leur publication. Créez votre boutique à 0 FCFA, sans abonnement ni paiement.</p></div><Button asChild><Link to="/creer-boutique">Créer ma boutique <ArrowRight/></Link></Button></div>}
    </div>
  </section>
}
