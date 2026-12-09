import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BadgePercent, BellOff, BellRing, CheckCircle2, X } from 'lucide-react'
import { Button } from './ui/button'
import { useMarket } from '@/lib/market-context'
import { acknowledgeAlert, newPromotions, saveAlert, subscribeAlert, usePromotionAlert } from '@/lib/promotion-alerts'

/** Encadré d'inscription à l'alerte, sur la page Promotions. */
export function PromotionAlertSignup() {
  const { products } = useMarket()
  const alert = usePromotionAlert()
  const [failed, setFailed] = useState(false)
  const toggle = (subscribe: boolean) => setFailed(!saveAlert(subscribe ? subscribeAlert(products) : null))
  return <section className="container-site" aria-labelledby="promo-alert-title">
    <div className="promo-alert">
      <span className="promo-alert-icon" aria-hidden="true">{alert.subscribed ? <CheckCircle2/> : <BellRing/>}</span>
      <div className="promo-alert-text">
        <h2 id="promo-alert-title">{alert.subscribed ? 'Alerte promotions activée' : 'Ne manquez aucune promotion'}</h2>
        <p role="status">{alert.subscribed
          ? 'Dès qu’une nouvelle offre est publiée, un message vous l’annonce en haut du site lors de votre prochaine visite sur cet appareil.'
          : 'Activez l’alerte : dès qu’une boutique publie une nouvelle offre, un message vous l’annonce en haut du site à votre prochaine visite. Gratuit, sans compte ni adresse e-mail.'}</p>
        {failed && <p role="alert" className="promo-alert-error">Votre navigateur bloque l’enregistrement sur cet appareil (navigation privée ?). L’alerte n’a pas pu être modifiée.</p>}
      </div>
      {alert.subscribed
        ? <Button variant="outline" onClick={() => toggle(false)}><BellOff/>Désactiver l’alerte</Button>
        : <Button size="lg" onClick={() => toggle(true)}><BellRing/>M’alerter des nouvelles promotions</Button>}
    </div>
  </section>
}

/** Message affiché sur tout le site à un visiteur inscrit quand de nouvelles promotions sont parues. */
export function PromotionAlertNotice() {
  const { products } = useMarket()
  const alert = usePromotionAlert()
  const fresh = newPromotions(products, alert)
  const first = fresh[0]
  if (!first) return null
  const acknowledge = () => { saveAlert(acknowledgeAlert(products, alert)) }
  return <div className="container-site my-3"><div role="status" className="notice grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
    <BadgePercent className="mt-0.5 size-5 shrink-0" aria-hidden="true"/>
    <div className="min-w-0">
      <p className="break-words font-semibold">{fresh.length === 1 ? `Nouvelle promotion : ${first.name} à −${first.discount} %.` : `${fresh.length} nouvelles promotions, dont ${first.name} à −${first.discount} %.`}</p>
      <Link to="/promotions" hash="offres" onClick={acknowledge} className="mt-1 inline-flex items-center gap-1 font-semibold underline">Voir les promotions <ArrowRight className="size-3.5"/></Link>
    </div>
    <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Fermer l’alerte promotions" onClick={acknowledge}><X/></Button>
  </div></div>
}
