import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { ArrowRight, CheckCircle2, Clock, Bell, Store, Package } from 'lucide-react'
import { Button } from './ui/button'
import { useMarket } from '@/lib/market-context'
import { readSellerStores } from '@/lib/d1-products.functions'
import { StoreRequestTracker } from './store-request-status'
import type { SellerStore } from '@/lib/d1-products-schema'

export function StoreCreationConfirmation({ id }: { id?: string }) {
  const { favoriteState } = useMarket()
  const read = useServerFn(readSellerStores)
  const [store, setStore] = useState<SellerStore | null>(null)
  const [loading, setLoading] = useState(Boolean(id))
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setStore(null)
    setError('')
    if (!id || !favoriteState.user) {
      setLoading(false)
      return () => { active = false }
    }
    setLoading(true)
    void read().then(result => {
      if (!active) return
      if (result.error) setError(result.error)
      else setStore(result.stores.find(candidate => candidate.id === id) ?? null)
    }).catch(() => {
      if (active) setError('La demande n’a pas pu être vérifiée. Consultez Mes boutiques avant de créer une nouvelle demande.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [favoriteState.user?.id, id, read])

  if (favoriteState.loading || loading) return <main className="container-site page-main"><p role="status">Vérification de votre demande…</p></main>

  if (!favoriteState.user) return <main className="container-site page-main"><div className="empty-state"><h1>Connexion requise</h1><p className="mb-5">Connectez-vous pour vérifier votre demande de création de boutique.</p><Button asChild><Link to="/mon-compte">Me connecter</Link></Button></div></main>

  if (error) return <main className="container-site page-main"><div className="empty-state"><h1>Confirmation indisponible</h1><p role="alert" className="notice mb-5">{error}</p><Button asChild><Link to="/mes-boutiques">Consulter mes boutiques</Link></Button></div></main>

  if (!store) return <main className="container-site page-main"><div className="empty-state"><h1>Confirmation indisponible</h1><p className="mb-5 text-muted-foreground">Aucune demande correspondante n’a été confirmée dans votre compte. Consultez Mes boutiques avant de réessayer.</p><Button asChild><Link to="/mes-boutiques">Consulter mes boutiques</Link></Button></div></main>

  const statusText = store.status === 'pending'
    ? 'Votre boutique est enregistrée et en attente de validation administrative. Elle n’est pas encore publique.'
    : store.status === 'active'
      ? 'Votre boutique est validée. Vérifiez sa présence dans l’annuaire depuis Mes boutiques.'
      : store.status === 'rejected'
        ? 'L’administration a refusé cette demande. La boutique n’est pas publiée.'
        : 'Votre boutique est enregistrée, mais sa publication est actuellement suspendue.'

  return <main className="container-site page-main">
    <section className="mx-auto max-w-3xl" aria-labelledby="confirmation-title">
      <CheckCircle2 className="mb-5 size-12 text-success" aria-hidden="true"/>
      <div className="eyebrow">DEMANDE ENREGISTRÉE</div>
      <h1 id="confirmation-title">Demande de boutique enregistrée</h1>
      <p className="mt-4 leading-relaxed text-muted-foreground"><strong className="text-foreground">{store.name}</strong> — {statusText}</p>

      <div className="notice my-7" role="note">
        <strong className="mb-1 block text-lg">0 FCFA — aucun paiement requis</strong>
        <p>La création de votre boutique est gratuite. Aucun abonnement n’est souscrit et aucun paiement n’est demandé pour cette demande ou sa validation.</p>
      </div>

      <section className="mb-7 rounded-md border border-border bg-card p-5" aria-labelledby="tracking-title">
        <h2 id="tracking-title" className="mb-4 text-2xl">Suivi de votre demande</h2>
        <StoreRequestTracker store={store}/>
        <p className="mt-4 text-sm text-muted-foreground">Ce suivi reste disponible à tout moment dans Mon compte.</p>
      </section>

      <section aria-labelledby="next-steps-title">
        <h2 id="next-steps-title" className="mb-5 text-2xl">Les prochaines étapes</h2>
        <ol className="space-y-4">
          {[
            { icon: Clock, title: 'Validation administrative', text: 'L’administration examine votre demande avant toute publication.' },
            { icon: Bell, title: 'Notification sur le site', text: 'Après validation, un message vous prévient lors de votre connexion, avec un lien vers votre boutique.' },
            { icon: Store, title: 'Présence dans l’annuaire', text: 'Utilisez « Vérifier dans l’annuaire » dans Mes boutiques pour confirmer que votre boutique est publique.' },
            { icon: Package, title: 'Ajout de vos produits', text: 'Une fois la boutique active, ajoutez vos produits, leurs prix et leurs photos depuis Mes produits.' },
          ].map(({ icon: Icon, title, text }, index) => <li key={title} className="flex gap-4 rounded-md border border-border bg-card p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground" aria-hidden="true">{index + 1}</span>
            <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true"/>
            <div><h3 className="text-base font-semibold">{title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p></div>
          </li>)}
        </ol>
      </section>

      <div className="mt-7 flex flex-wrap gap-3">
        <Button asChild><Link to="/premiere-boutique">Continuer vers mes premiers produits <ArrowRight/></Link></Button>
        <Button asChild><Link to="/mon-compte" hash="demandes-boutique">Suivre ma demande <ArrowRight/></Link></Button>
        <Button variant="outline" asChild><Link to="/mes-boutiques">Mes boutiques</Link></Button>
        <Button variant="outline" asChild><Link to="/">Retour à l’accueil</Link></Button>
      </div>
    </section>
  </main>
}
