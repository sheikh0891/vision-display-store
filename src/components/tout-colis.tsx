import { useCallback, useEffect, useState, type FormEvent } from 'react'
import heroImage from '@/assets/tout-colis-hero.jpg'
import doorstepImage from '@/assets/tout-colis-doorstep.jpg'
import internationalImage from '@/assets/tout-colis-international.jpg'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { CheckCircle2, MapPin, Package, Quote, RefreshCw, Search, Send, Star, Truck } from 'lucide-react'
import { Button } from './ui/button'
import { useMarket } from '@/lib/market-context'
import { readPublishedReviews } from '@/lib/parcel-reviews.functions'
import type { ParcelReview } from '@/lib/parcel-reviews-schema'
import { formatMoney } from '@/lib/catalog'
import { createParcel, readMyParcels, respondToParcel, trackParcel, type ParcelListStatus } from '@/lib/parcels.functions'
import { formatWeight, parcelInput, parcelStatusLabels, PARCEL_REFERENCE, type Parcel, type ParcelStatus, type TrackedParcel } from '@/lib/parcels-schema'

const statusTone: Record<ParcelStatus, string> = {
  pending: 'bg-secondary text-foreground',
  quoted: 'bg-accent text-foreground',
  confirmed: 'bg-primary text-primary-foreground',
  in_transit: 'bg-primary text-primary-foreground',
  delivered: 'bg-success text-background',
  cancelled: 'bg-muted text-muted-foreground',
}
const steps: ParcelStatus[] = ['pending', 'quoted', 'confirmed', 'in_transit', 'delivered']
const day = (value: string) => { const d = new Date(`${value.replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }

export function StatusBadge({ status }: { status: ParcelStatus }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone[status]}`}>{parcelStatusLabels[status]}</span>
}
function Progress({ status }: { status: ParcelStatus }) {
  if (status === 'cancelled') return null
  const reached = steps.indexOf(status)
  return <ol className="mt-3 grid grid-cols-5 gap-1" aria-label="Étapes de l’expédition">{steps.map((step, i) => <li key={step} className="min-w-0"><span className={`block h-1.5 rounded-full ${i <= reached ? 'bg-primary' : 'bg-border'}`}/><span className={`mt-1 block text-[10px] leading-tight ${i <= reached ? 'font-semibold' : 'text-muted-foreground'}`}>{parcelStatusLabels[step]}</span></li>)}</ol>
}

function RequestForm({ onCreated }: { onCreated: (parcel: Parcel) => void }) {
  const create = useServerFn(createParcel)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const f = new FormData(form)
    const field = (name: string) => String(f.get(name) ?? '')
    const parsed = parcelInput.safeParse({ sender_name: field('sender_name'), sender_phone: field('sender_phone'), origin_city: field('origin_city'), recipient_name: field('recipient_name'), recipient_phone: field('recipient_phone'), destination_city: field('destination_city'), destination_country: field('destination_country'), weight_kg: Number(field('weight_kg').replace(',', '.')), description: field('description') })
    if (!parsed.success) { setError('Vérifiez les informations saisies : noms, téléphones (chiffres uniquement), villes et poids entre 0,1 et 1 000 kg.'); return }
    setBusy(true); setError(null)
    try {
      const result = await create({ data: parsed.data })
      if (result.parcel) { form.reset(); onCreated(result.parcel) } else setError(result.error)
    } catch { setError('Votre demande n’a pas été enregistrée. Réessayez dans un instant.') } finally { setBusy(false) }
  }
  const input = (name: string, label: string, props: Record<string, string | number> = {}) => <label className="block min-w-0 text-sm">{label}<input name={name} className="form-input mt-2" required {...props}/></label>
  return <form onSubmit={e => void submit(e)} className="space-y-6" noValidate={false}>
    <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-lg font-semibold">Expéditeur</legend>{input('sender_name', 'Nom complet', { autoComplete: 'name', maxLength: 120 })}{input('sender_phone', 'Téléphone', { type: 'tel', autoComplete: 'tel', placeholder: '+221 77 000 00 00', maxLength: 20 })}<div className="sm:col-span-2">{input('origin_city', 'Ville de départ', { placeholder: 'Dakar', maxLength: 80 })}</div></fieldset>
    <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-lg font-semibold">Destinataire</legend>{input('recipient_name', 'Nom complet', { maxLength: 120 })}{input('recipient_phone', 'Téléphone', { type: 'tel', maxLength: 20 })}{input('destination_city', 'Ville de destination', { maxLength: 80 })}{input('destination_country', 'Pays', { defaultValue: 'Sénégal', maxLength: 80 })}</fieldset>
    <fieldset className="grid gap-4"><legend className="mb-3 text-lg font-semibold">Colis</legend>{input('weight_kg', 'Poids estimé (kg)', { type: 'number', min: 0.1, max: 1000, step: 0.1, inputMode: 'decimal' })}<label className="block text-sm">Contenu du colis<textarea name="description" className="form-input mt-2 h-24" required minLength={3} maxLength={500} placeholder="Ex. : vêtements, deux cartons"/></label></fieldset>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={busy} className="w-full sm:w-auto"><Send/>{busy ? 'Envoi…' : 'Envoyer ma demande de devis'}</Button>
    <p className="text-xs text-muted-foreground">Le prix vous est communiqué par devis. Aucun paiement en ligne n’est effectué.</p>
  </form>
}

function ParcelCard({ parcel, onChange }: { parcel: Parcel; onChange: (parcel: Parcel) => void }) {
  const respond = useServerFn(respondToParcel)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const act = async (action: 'accept' | 'cancel') => {
    setBusy(true); setError(null)
    try { const result = await respond({ data: { id: parcel.id, action } }); if (result.parcel) onChange(result.parcel); else setError(result.error) }
    catch { setError('L’action n’a pas été enregistrée. Réessayez dans un instant.') } finally { setBusy(false) }
  }
  return <article className="rounded-lg border border-border bg-card p-4 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="font-mono text-sm font-bold">{parcel.reference}</p><p className="mt-1 flex items-center gap-1 text-sm"><MapPin className="size-3.5 shrink-0 text-primary"/><span className="break-words">{parcel.origin_city} → {parcel.destination_city}, {parcel.destination_country}</span></p></div><StatusBadge status={parcel.status}/></div>
    <p className="mt-2 break-words text-sm text-muted-foreground">{formatWeight(parcel.weight_grams)} · {parcel.description}</p>
    <p className="mt-1 text-xs text-muted-foreground">Pour {parcel.recipient_name} · demandé le {day(parcel.created_at)}</p>
    <Progress status={parcel.status}/>
    {parcel.quote_amount != null ? <p className="mt-3 text-sm">Devis : <strong className="text-base">{formatMoney(parcel.quote_amount)}</strong></p> : parcel.status === 'pending' && <p className="mt-3 text-sm text-muted-foreground">Votre devis est en préparation.</p>}
    {parcel.admin_note && <p className="notice mt-3 break-words">{parcel.admin_note}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {(parcel.status === 'pending' || parcel.status === 'quoted') && <div className="mt-4 flex flex-wrap gap-2">{parcel.status === 'quoted' && <Button size="sm" disabled={busy} onClick={() => void act('accept')}><CheckCircle2/>Accepter le devis</Button>}<Button size="sm" variant="outline" disabled={busy} onClick={() => void act('cancel')}>Annuler la demande</Button></div>}
  </article>
}

function Tracking() {
  const track = useServerFn(trackParcel)
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [parcel, setParcel] = useState<TrackedParcel | null>(null)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const value = reference.trim().toUpperCase()
    setParcel(null)
    if (!PARCEL_REFERENCE.test(value)) { setError('La référence ressemble à TC-ABCD2345.'); return }
    setBusy(true); setError(null)
    try { const result = await track({ data: { reference: value } }); setParcel(result.parcel); setError(result.error) }
    catch { setError('Le suivi est momentanément indisponible. Réessayez dans un instant.') } finally { setBusy(false) }
  }
  return <section className="rounded-lg border border-border bg-card p-5 shadow-sm" aria-labelledby="track-title"><h2 id="track-title" className="mb-1 text-2xl">Suivre un colis</h2><p className="mb-4 text-sm text-muted-foreground">Saisissez la référence reçue lors de votre demande.</p>
    <form onSubmit={e => void submit(e)} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><input className="form-input" aria-label="Référence du colis" placeholder="TC-ABCD2345" value={reference} onChange={e => setReference(e.target.value)} maxLength={11} autoCapitalize="characters"/><Button type="submit" disabled={busy}><Search/>Suivre</Button></form>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {parcel && <div className="mt-4" role="status"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-mono text-sm font-bold">{parcel.reference}</p><StatusBadge status={parcel.status}/></div><p className="mt-2 text-sm">{parcel.origin_city} → {parcel.destination_city}, {parcel.destination_country}</p><p className="mt-1 text-xs text-muted-foreground">Dernière mise à jour le {day(parcel.updated_at)}</p><Progress status={parcel.status}/></div>}
  </section>
}

export function ToutColisPage() {
  const { favoriteState } = useMarket()
  const userId = favoriteState.user?.id
  const read = useServerFn(readMyParcels)
  const [list, setList] = useState<{ status: ParcelListStatus | 'loading'; parcels: Parcel[]; error: string | null }>({ status: 'loading', parcels: [], error: null })
  const [created, setCreated] = useState<Parcel | null>(null)
  const load = useCallback(() => {
    setList(current => ({ ...current, status: 'loading' }))
    return read().then(result => setList(result)).catch(() => setList({ status: 'error', parcels: [], error: 'Vos expéditions sont momentanément indisponibles. Réessayez dans un instant.' }))
  }, [read])
  useEffect(() => { if (userId) void load(); else setList({ status: 'unauthenticated', parcels: [], error: null }) }, [userId, load])
  const replace = (parcel: Parcel) => setList(current => ({ ...current, parcels: current.parcels.map(p => p.id === parcel.id ? parcel : p) }))
  const signedIn = Boolean(userId)
  // Seuls les témoignages publiés par l'administration s'affichent ; sans eux, la section reste masquée.
  const readReviews = useServerFn(readPublishedReviews)
  const [reviews, setReviews] = useState<ParcelReview[]>([])
  useEffect(() => { let active = true; void readReviews().then(result => { if (active) setReviews(result.reviews) }).catch(() => {}); return () => { active = false } }, [readReviews])
  return <main>
    <section className="colis-hero" aria-labelledby="colis-title">
      <img src={heroImage} alt="Livreur TOUT COLIS portant un colis devant son véhicule de livraison à Dakar" width={1792} height={1008} fetchPriority="high"/>
      <div className="colis-hero-shade" aria-hidden="true"/>
      <div className="container-site colis-hero-content">
        <p className="colis-kicker"><span/>TOUT COLIS · SÉNÉGAL &amp; INTERNATIONAL</p>
        <h1 id="colis-title">Vos colis partent.<br/><em>Tout de suite.</em></h1>
        <p className="colis-lead">Décrivez votre envoi, recevez votre devis en FCFA, puis suivez votre colis à chaque étape avec sa référence.</p>
        <div className="colis-cta">
          <Button asChild size="lg"><a href="#demande"><Send/>Demander un devis</a></Button>
          <a className="colis-ghost" href="#suivi"><Truck aria-hidden="true"/>Suivre un colis</a>
        </div>
        <ul className="colis-proof">
          <li><strong>Devis</strong> sur demande, en FCFA</li>
          <li><strong>Suivi</strong> par référence</li>
          <li><strong>Aucun</strong> paiement en ligne</li>
        </ul>
      </div>
    </section>

    <section className="colis-steps" aria-label="Comment ça marche">
      <ol className="container-site">{([[Send, 'Votre demande', 'Départ, destination, poids et contenu.'], [Package, 'Votre devis', 'Le prix vous est communiqué ici, en FCFA.'], [Truck, 'Le suivi', 'Suivez chaque étape avec votre référence.']] as const).map(([Icon, title, text], index) => <li key={title}><span className="colis-step-number" aria-hidden="true">0{index + 1}</span><div><strong><Icon aria-hidden="true"/>{title}</strong><span>{text}</span></div></li>)}</ol>
    </section>

    <section className="container-site colis-showcase" aria-label="Nos expéditions">
      <figure><img src={doorstepImage} alt="Livreur remettant un colis à une cliente devant chez elle" width={1472} height={1104} loading="lazy"/><figcaption><span>AU SÉNÉGAL</span><strong>De la main à la main</strong><p>De Dakar aux régions, votre colis est remis à son destinataire.</p></figcaption></figure>
      <figure><img src={internationalImage} alt="Colis prêts à être chargés dans un avion-cargo" width={1472} height={1104} loading="lazy"/><figcaption><span>À L’INTERNATIONAL</span><strong>Le monde à portée de colis</strong><p>Indiquez le pays de destination : votre devis en tient compte.</p></figcaption></figure>
    </section>

    {reviews.length > 0 && <section className="container-site colis-reviews" aria-labelledby="reviews-title">
      <div className="colis-reviews-head"><p className="colis-kicker"><span/>AVIS CLIENTS</p><h2 id="reviews-title">Ils nous confient leurs colis</h2></div>
      <ul>{reviews.map(review => <li key={review.id}>
        <Quote className="colis-review-quote" aria-hidden="true"/>
        <span className="colis-review-stars" role="img" aria-label={`Note : ${review.rating} sur 5`}>{Array.from({ length: 5 }, (_, star) => <Star key={star} className={star < review.rating ? 'is-on' : undefined} aria-hidden="true"/>)}</span>
        <blockquote>{review.text}</blockquote>
        <footer><span className="colis-review-avatar" aria-hidden="true">{review.name.charAt(0).toUpperCase()}</span><div><strong>{review.name}</strong><span>{review.city}{review.route ? ` · ${review.route}` : ''}</span></div></footer>
      </li>)}</ul>
    </section>}

    <div className="container-site page-main colis-service" id="demande">
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-sm" aria-labelledby="request-title"><h2 id="request-title" className="mb-4 text-2xl">Demander une expédition</h2>
        {favoriteState.loading && !signedIn ? <p role="status" className="text-sm text-muted-foreground">Chargement…</p>
          : !signedIn ? <div><p className="notice mb-4">Connectez-vous pour envoyer une demande et retrouver vos expéditions.</p><Button asChild><Link to="/mon-compte">Me connecter pour continuer</Link></Button></div>
          : created ? <div role="status"><CheckCircle2 className="mb-3 size-10 text-success" aria-hidden="true"/><h3 className="text-xl">Demande enregistrée</h3><p className="mt-2 text-sm">Votre référence : <strong className="font-mono">{created.reference}</strong></p><p className="mt-2 text-sm text-muted-foreground">Votre devis apparaîtra dans « Mes expéditions » dès qu’il sera prêt.</p><Button className="mt-4" variant="outline" onClick={() => setCreated(null)}>Nouvelle demande</Button></div>
          : <RequestForm onCreated={parcel => { setCreated(parcel); setList(current => ({ status: 'ok', error: null, parcels: [parcel, ...current.parcels] })) }}/>}
      </section>
      <div className="min-w-0 space-y-8">
        <div id="suivi" className="scroll-mt-6"><Tracking/></div>
        {signedIn && <section aria-labelledby="mine-title"><div className="mb-4 flex items-center justify-between gap-3"><h2 id="mine-title" className="text-2xl">Mes expéditions</h2><Button variant="outline" size="sm" disabled={list.status === 'loading'} onClick={() => void load()}><RefreshCw/>Actualiser</Button></div>
          {list.status === 'loading' && !list.parcels.length && <p role="status" className="text-sm text-muted-foreground">Chargement de vos expéditions…</p>}
          {list.error && list.status !== 'loading' && <p role="alert" className="notice">{list.error}</p>}
          {list.status === 'ok' && !list.parcels.length && <p className="text-sm text-muted-foreground">Vous n’avez pas encore d’expédition.</p>}
          <div className="space-y-3">{list.parcels.map(parcel => <ParcelCard key={parcel.id} parcel={parcel} onChange={replace}/>)}</div>
        </section>}
      </div>
    </div>
    </div>
  </main>
}
