import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowRight, Images, Store, BadgeCheck } from 'lucide-react'
import { Button } from './ui/button'
import banner from '@/assets/boutique-banner.jpg'

/** Présentation de l'offre gratuite ; l'annuaire et les produits restent issus du catalogue réel. */
export function StoreInvitation() {
  return <>
    <section className="store-invitation" aria-labelledby="store-invitation-title">
      <img src={banner} width={1536} height={768} alt="Vitrine de mode avec robes, sacs et parfums" fetchPriority="high"/>
      <div className="store-invitation-shade"/>
      <div className="container-site store-invitation-content">
        <p className="store-invitation-kicker">ENTREPRENEURS · ARTISANS · COMMERÇANTS</p>
        <h1 id="store-invitation-title">Votre boutique.<br/><em>Votre ambition.</em></h1>
        <p className="store-invitation-lead">Donnez une nouvelle vitrine à votre activité sur TOUT∞SUITE ANNONCES. Mode, beauté, high-tech ou créations locales : votre savoir-faire mérite d’être vu.</p>
        <div className="store-invitation-price"><strong>0 <span>FCFA</span></strong><span>Sans abonnement.<br/>Sans paiement.</span></div>
        <div className="store-invitation-actions">
          <Button asChild size="lg"><Link to="/creer-boutique">Créer gratuitement ma boutique <ArrowRight/></Link></Button>
          <Button asChild variant="outline" size="lg"><a href="#annuaire">Découvrir les boutiques <ArrowDown/></a></Button>
        </div>
        <p className="store-invitation-note">Votre demande est examinée par l’administration avant publication.</p>
        <Link to="/premiere-boutique" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold underline">Première boutique ? Suivre le parcours guidé <ArrowRight className="size-4"/></Link>
      </div>
    </section>
    <section className="store-invitation-benefits" aria-label="Votre boutique gratuite">
      <div className="container-site">
        <div><Store aria-hidden="true"/><span><strong>Une page à votre nom</strong><span>Votre activité, votre identité.</span></span></div>
        <div><Images aria-hidden="true"/><span><strong>Vos produits en vitrine</strong><span>Photos, prix et promotions.</span></span></div>
        <div><BadgeCheck aria-hidden="true"/><span><strong>Une place dans l’annuaire</strong><span>Après validation de votre boutique.</span></span></div>
      </div>
    </section>
  </>
}
