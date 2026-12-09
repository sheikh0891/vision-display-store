import { useCallback, useEffect, useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { Eye, EyeOff, Plus, RefreshCw, Save, Star, Trash2 } from 'lucide-react'
import { Button } from './ui/button'
import { createAdminReview, deleteAdminReview, readAdminReviews, updateAdminReview } from '@/lib/parcel-reviews.functions'
import { reviewInput, type AdminParcelReview } from '@/lib/parcel-reviews-schema'

type Draft = { name: string; city: string; route: string; rating: number; text: string }
const empty: Draft = { name: '', city: '', route: '', rating: 5, text: '' }
const INVALID = 'Indiquez le prénom, la ville, une note de 1 à 5 et un texte d’au moins 10 caractères.'

function Fields({ draft, onChange, prefix }: { draft: Draft; onChange: (draft: Draft) => void; prefix: string }) {
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => onChange({ ...draft, [key]: value })
  return <div className="grid gap-3 sm:grid-cols-2">
    <label className="block text-sm">Prénom du client<input className="form-input mt-1" maxLength={60} value={draft.name} onChange={e => set('name', e.target.value)} placeholder="Ex. : Awa D."/></label>
    <label className="block text-sm">Ville<input className="form-input mt-1" maxLength={60} value={draft.city} onChange={e => set('city', e.target.value)} placeholder="Ex. : Dakar"/></label>
    <label className="block text-sm">Trajet (facultatif)<input className="form-input mt-1" maxLength={80} value={draft.route} onChange={e => set('route', e.target.value)} placeholder="Ex. : Dakar → Thiès"/></label>
    <label className="block text-sm">Note<select className="form-input mt-1" value={draft.rating} onChange={e => set('rating', Number(e.target.value))}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} sur 5</option>)}</select></label>
    <label className="block text-sm sm:col-span-2">Témoignage<textarea id={`${prefix}-text`} className="form-input mt-1 min-h-24" maxLength={600} value={draft.text} onChange={e => set('text', e.target.value)} placeholder="Les mots du client, tels qu’il les a écrits."/></label>
  </div>
}

function ReviewRow({ review, onSaved }: { review: AdminParcelReview; onSaved: () => Promise<void> }) {
  const update = useServerFn(updateAdminReview)
  const remove = useServerFn(deleteAdminReview)
  const [draft, setDraft] = useState<Draft>({ name: review.name, city: review.city, route: review.route ?? '', rating: review.rating, text: review.text })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)
  const run = async (action: () => Promise<{ error: string | null }>, done: string) => {
    setBusy(true); setMessage(null)
    try {
      const result = await action()
      if (result.error) setMessage({ error: true, text: result.error }); else { setMessage({ error: false, text: done }); await onSaved() }
    } catch { setMessage({ error: true, text: 'L’action n’a pas été enregistrée.' }) } finally { setBusy(false) }
  }
  const save = () => {
    const parsed = reviewInput.safeParse(draft)
    if (!parsed.success) { setMessage({ error: true, text: INVALID }); return }
    void run(() => update({ data: { id: review.id, changes: parsed.data } }), 'Modifications enregistrées.')
  }
  return <article className="rounded-lg border border-border bg-card p-4 shadow-sm">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <p className="flex items-center gap-1 text-sm font-semibold"><Star className="size-4 fill-primary text-primary" aria-hidden="true"/>{review.rating} sur 5 · {review.name}</p>
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${review.published ? 'bg-success/10 text-success' : 'bg-secondary text-muted-foreground'}`}>{review.published ? 'Publié sur la page' : 'Non publié'}</span>
    </div>
    <Fields draft={draft} onChange={setDraft} prefix={review.id}/>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button size="sm" disabled={busy} onClick={save}><Save/>Enregistrer</Button>
      {review.published
        ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => update({ data: { id: review.id, changes: { published: false } } }), 'Témoignage retiré de la page.')}><EyeOff/>Retirer de la page</Button>
        : <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => update({ data: { id: review.id, changes: { published: true } } }), 'Témoignage publié.')}><Eye/>Publier</Button>}
      <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => { if (window.confirm(`Supprimer définitivement le témoignage de ${review.name} ?`)) void run(() => remove({ data: { id: review.id } }), 'Témoignage supprimé.') }}><Trash2/>Supprimer</Button>
      {message && <span role={message.error ? 'alert' : 'status'} className={`text-sm ${message.error ? 'text-destructive' : 'text-success'}`}>{message.text}</span>}
    </div>
  </article>
}

/** Admin: add, edit, publish, withdraw and delete the TOUT COLIS testimonials. */
export function AdminParcelReviews() {
  const read = useServerFn(readAdminReviews)
  const create = useServerFn(createAdminReview)
  const [state, setState] = useState<{ loading: boolean; reviews: AdminParcelReview[]; error: string | null }>({ loading: true, reviews: [], error: null })
  const [draft, setDraft] = useState<Draft>(empty)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)
  const load = useCallback(async () => {
    try { const result = await read(); setState({ loading: false, reviews: result.reviews, error: result.error }) }
    catch { setState({ loading: false, reviews: [], error: 'Les témoignages sont momentanément indisponibles.' }) }
  }, [read])
  useEffect(() => { void load() }, [load])
  const add = async () => {
    const parsed = reviewInput.safeParse(draft)
    if (!parsed.success) { setMessage({ error: true, text: INVALID }); return }
    setBusy(true); setMessage(null)
    try {
      const result = await create({ data: parsed.data })
      if (result.error) setMessage({ error: true, text: result.error })
      else { setDraft(empty); setMessage({ error: false, text: 'Témoignage ajouté, non publié. Utilisez « Publier » pour l’afficher.' }); await load() }
    } catch { setMessage({ error: true, text: 'Le témoignage n’a pas été enregistré.' }) } finally { setBusy(false) }
  }
  const published = state.reviews.filter(review => review.published).length
  return <section className="mt-10 space-y-4 border-t border-border pt-8" aria-labelledby="admin-reviews-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 id="admin-reviews-title" className="text-xl">Témoignages clients</h2><p className="text-sm text-muted-foreground">Seuls les témoignages publiés apparaissent sur la page Tout Colis. N’ajoutez que de vrais avis de clients.{!state.loading && !state.error ? ` ${published} publié${published > 1 ? 's' : ''} sur ${state.reviews.length}.` : ''}</p></div>
      <Button variant="outline" size="sm" onClick={() => void load()}><RefreshCw/>Actualiser</Button>
    </div>
    <div className="rounded-lg border border-dashed border-border bg-card p-4">
      <h3 className="mb-3 text-base font-semibold">Ajouter un témoignage</h3>
      <Fields draft={draft} onChange={setDraft} prefix="new"/>
      <div className="mt-3 flex flex-wrap items-center gap-3"><Button size="sm" disabled={busy} onClick={() => void add()}><Plus/>{busy ? 'Enregistrement…' : 'Ajouter'}</Button>{message && <span role={message.error ? 'alert' : 'status'} className={`text-sm ${message.error ? 'text-destructive' : 'text-success'}`}>{message.text}</span>}</div>
    </div>
    {state.loading && <p role="status" className="text-sm text-muted-foreground">Chargement…</p>}
    {state.error && <p role="alert" className="notice">{state.error}</p>}
    {!state.loading && !state.error && !state.reviews.length && <p className="text-sm text-muted-foreground">Aucun témoignage pour le moment.</p>}
    {state.reviews.map(review => <ReviewRow key={`${review.id}-${review.updated_at}`} review={review} onSaved={load}/>)}
  </section>
}
