import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, BadgePercent, BellOff, BellRing, CheckCircle2, X } from 'lucide-react'
import { Button } from './ui/button'
import { useMarket } from '@/lib/market-context'
import { disablePromotionPush, enablePromotionPush, pushConfigured, type PushResult } from '@/lib/onesignal'
import { acknowledgeAlert, newPromotions, saveAlert, subscribeAlert, usePromotionAlert } from '@/lib/promotion-alerts'

/** Encadré d'inscription à l'alerte, sur la page Promotions. */
export function PromotionAlertSignup() {
  const { products } = useMarket()
  const alert = usePromotionAlert()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [push, setPush] = useState<PushResult | null>(null)
  const subscribe = async () => {
    setBusy(true)
    // La demande d'autorisation part du clic ; l'alerte sur le site est enregistrée même si le navigateur refuse.
    const result = pushConfigured() ? await enablePromotionPush() : null
    setPush(result)
    setFailed(!saveAlert({ ...subscribeAlert(products), push: result === 'enabled' }))
    setBusy(false)
  }
  const unsubscribe = async () => {
    setBusy(true)
    if (alert.push) await disablePromotionPush()
    setPush(null)
    setFailed(!saveAlert(null))
    setBusy(false)
  }
  return <section className="container-site" aria-labelledby="promo-alert-title">
    <div className="promo-alert">
      <span className="promo-alert-icon" aria-hidden="true">{alert.subscribed ? <CheckCircle2/> : <BellRing/>}</span>
      <div className="promo-alert-text">
        <h2 id="promo-alert-title">{alert.subscribed ? 'Alerte promotions activée' : 'Ne manquez aucune promotion'}</h2>
        <p role="status">{alert.subscribed
          ? alert.push
            ? 'Dès qu’une boutique publie une nouvelle offre, vous recevez une notification sur cet appareil, même si le site est fermé.'
            : 'Dès qu’une nouvelle offre est publiée, un message vous l’annonce en haut du site lors de votre prochaine visite sur cet appareil.'
          : pushConfigured()
            ? 'Activez l’alerte : dès qu’une boutique publie une nouvelle offre, vous recevez une notification sur cet appareil. Gratuit, sans compte ni adresse e-mail.'
            : 'Activez l’alerte : dès qu’une boutique publie une nouvelle offre, un message vous l’annonce en haut du site à votre prochaine visite. Gratuit, sans compte ni adresse e-mail.'}</p>
        {alert.subscribed && !alert.push && push === 'denied' && <p className="promo-alert-note">Les notifications sont bloquées par votre navigateur. Autorisez-les dans ses réglages, puis réactivez l’alerte pour être prévenu même site fermé.</p>}
        {alert.subscribed && !alert.push && push === 'unavailable' && <p className="promo-alert-note">Les notifications ne sont pas disponibles sur ce navigateur : l’alerte s’affichera sur le site.</p>}
        {failed && <p role="alert" className="promo-alert-error">Votre navigateur bloque l’enregistrement sur cet appareil (navigation privée ?). L’alerte n’a pas pu être modifiée.</p>}
      </div>
      {alert.subscribed
        ? <Button variant="outline" disabled={busy} onClick={() => void unsubscribe()}><BellOff/>Désactiver l’alerte</Button>
        : <Button size="lg" disabled={busy} onClick={() => void subscribe()}><BellRing/>M’alerter des nouvelles promotions</Button>}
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
