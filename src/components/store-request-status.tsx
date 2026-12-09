import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { ArrowRight, Check, Clock, RefreshCw, X } from 'lucide-react'
import { Button } from './ui/button'
import { readSellerStores } from '@/lib/d1-products.functions'
import type { SellerStore } from '@/lib/d1-products-schema'

export type RequestStep = {
  key: 'sent' | 'review' | 'decision'
  title: string
  text: string
  state: 'done' | 'current' | 'upcoming' | 'refused'
}

/** Étapes du suivi, déduites uniquement du statut relu auprès du compte. */
export function storeRequestSteps(status: SellerStore['status']): RequestStep[] {
  const sent: RequestStep = { key: 'sent', title: 'Demande envoyée', text: 'Votre demande gratuite est enregistrée.', state: 'done' }
  if (status === 'pending') return [
    sent,
    { key: 'review', title: 'Examen par l’administration', text: 'Votre demande est en cours d’examen. La boutique n’est pas encore publique.', state: 'current' },
    { key: 'decision', title: 'Décision', text: 'Vous verrez ici si la boutique est validée ou refusée.', state: 'upcoming' },
  ]
  const review: RequestStep = { key: 'review', title: 'Examen par l’administration', text: 'L’administration a examiné votre demande.', state: 'done' }
  if (status === 'active') return [sent, review, { key: 'decision', title: 'Boutique validée', text: 'Votre boutique est validée et visible dans l’annuaire.', state: 'done' }]
  if (status === 'rejected') return [sent, review, { key: 'decision', title: 'Demande refusée', text: 'L’administration a refusé cette demande. La boutique n’est pas publiée.', state: 'refused' }]
  return [sent, review, { key: 'decision', title: 'Boutique suspendue', text: 'La publication est suspendue. Une réactivation par l’administration est nécessaire.', state: 'refused' }]
}

export const storeStatusLabel: Record<SellerStore['status'], string> = {
  pending: 'En attente de validation',
  active: 'Validée',
  rejected: 'Refusée',
  suspended: 'Suspendue',
}

/** Les dates D1 sont en UTC au format « AAAA-MM-JJ HH:MM:SS ». */
export function formatRequestDate(value?: string | null) {
  if (!value) return ''
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

const dot: Record<RequestStep['state'], string> = {
  done: 'bg-success text-inverse',
  current: 'bg-primary text-primary-foreground',
  upcoming: 'border border-border bg-background text-muted-foreground',
  refused: 'bg-destructive text-destructive-foreground',
}

export function StoreRequestTracker({ store }: { store: SellerStore }) {
  const steps = storeRequestSteps(store.status)
  const sentOn = formatRequestDate(store.created_at)
  const decidedOn = store.status === 'pending' ? '' : formatRequestDate(store.updated_at)
  return <ol className="space-y-3" aria-label={`Suivi de la demande pour ${store.name}`}>
    {steps.map((step, index) => <li key={step.key} className="flex gap-3" aria-current={step.state === 'current' ? 'step' : undefined}>
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${dot[step.state]}`} aria-hidden="true">
        {step.state === 'done' ? <Check className="size-4"/> : step.state === 'refused' ? <X className="size-4"/> : step.state === 'current' ? <Clock className="size-4"/> : index + 1}
      </span>
      <div className="min-w-0">
        <p className={`font-semibold ${step.state === 'upcoming' ? 'text-muted-foreground' : ''}`}>
          {step.title}
          {step.state === 'current' && <span className="ml-2 text-xs font-normal text-muted-foreground">(en cours)</span>}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {step.text}
          {step.key === 'sent' && sentOn ? ` Envoyée le ${sentOn}.` : ''}
          {step.key === 'decision' && decidedOn ? ` Mise à jour le ${decidedOn}.` : ''}
        </p>
      </div>
    </li>)}
  </ol>
}

/** Suivi des demandes de boutique dans Mon compte : rien n’est affiché sans relecture réussie. */
export function StoreRequestsPanel() {
  const read = useServerFn(readSellerStores)
  const [stores, setStores] = useState<SellerStore[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await read()
      if (result.error) { setStores([]); setError('Le suivi de vos demandes n’a pas pu être chargé. Réessayez dans un instant.') }
      else setStores(result.stores)
    } catch {
      setStores([])
      setError('Le suivi de vos demandes n’a pas pu être chargé. Réessayez dans un instant.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])
  useEffect(() => {
    if (!loading && window.location.hash === '#demandes-boutique') document.getElementById('demandes-boutique')?.scrollIntoView({ block: 'start' })
  }, [loading])

  return <section id="demandes-boutique" className="mt-8 scroll-mt-24" aria-labelledby="store-requests-title">
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id="store-requests-title" className="text-2xl">Mes demandes de boutique</h2>
      <Button size="icon" variant="outline" aria-label="Actualiser le suivi de mes demandes" disabled={loading} onClick={() => void load()}><RefreshCw/></Button>
    </div>
    {loading ? <p role="status">Chargement du suivi…</p>
      : error ? <p role="alert" className="notice">{error}</p>
      : !stores.length ? <div className="rounded-md border border-border bg-card p-5">
          <p className="mb-4 text-muted-foreground">Vous n’avez pas encore envoyé de demande de boutique. La création est gratuite.</p>
          <Button asChild><Link to="/creer-boutique">Créer gratuitement ma boutique</Link></Button>
        </div>
      : <div className="space-y-4">
          {stores.map(store => <article key={store.id} className="rounded-md border border-border bg-card p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <h3 className="min-w-0 break-words text-lg font-semibold">{store.name}</h3>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${store.status === 'active' ? 'bg-success/10 text-success' : store.status === 'pending' ? 'bg-primary/20 text-foreground' : 'bg-destructive/10 text-destructive'}`}>{storeStatusLabel[store.status]}</span>
            </div>
            <StoreRequestTracker store={store}/>
            <div className="mt-4 flex flex-wrap gap-2">
              {store.status === 'active'
                ? <Button asChild><Link to="/boutique/$id" params={{ id: store.id }}>Ouvrir ma boutique <ArrowRight/></Link></Button>
                : store.status === 'rejected'
                  ? <Button variant="outline" asChild><Link to="/contact">Contacter l’administration</Link></Button>
                  : null}
              <Button variant="outline" asChild><Link to="/mes-boutiques">Mes boutiques</Link></Button>
            </div>
          </article>)}
        </div>}
  </section>
}
