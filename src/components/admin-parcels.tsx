import { useCallback, useEffect, useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { RefreshCw, Save } from 'lucide-react'
import { Button } from './ui/button'
import { StatusBadge } from './tout-colis'
import { formatMoney } from '@/lib/catalog'
import { readAdminParcels, updateAdminParcel } from '@/lib/parcels.functions'
import { formatWeight, parcelStatuses, parcelStatusLabels, type AdminParcel, type ParcelStatus } from '@/lib/parcels-schema'

function ParcelRow({ parcel, onSaved }: { parcel: AdminParcel; onSaved: () => Promise<void> }) {
  const update = useServerFn(updateAdminParcel)
  const [quote, setQuote] = useState(parcel.quote_amount == null ? '' : String(parcel.quote_amount))
  const [status, setStatus] = useState<ParcelStatus>(parcel.status)
  const [note, setNote] = useState(parcel.admin_note ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null)
  const save = async () => {
    const amount = quote.trim() === '' ? null : Number(quote)
    if (amount != null && (!Number.isInteger(amount) || amount < 100)) { setMessage({ error: true, text: 'Le devis doit être un montant entier en FCFA (100 minimum).' }); return }
    const changes = {
      ...(status !== parcel.status ? { status } : {}),
      ...(amount != null && amount !== parcel.quote_amount ? { quote_amount: amount } : {}),
      ...(note.trim() !== (parcel.admin_note ?? '') ? { admin_note: note.trim() } : {}),
    }
    if (!Object.keys(changes).length) { setMessage({ error: true, text: 'Aucune modification à enregistrer.' }); return }
    setBusy(true); setMessage(null)
    try {
      const result = await update({ data: { id: parcel.id, changes } })
      if (result.error) setMessage({ error: true, text: result.error }); else { setMessage({ error: false, text: 'Enregistré.' }); await onSaved() }
    } catch { setMessage({ error: true, text: 'La modification n’a pas été enregistrée.' }) } finally { setBusy(false) }
  }
  return <article className="rounded-lg border border-border bg-card p-4 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="font-mono text-sm font-bold">{parcel.reference}</p><p className="break-words text-sm">{parcel.origin_city} → {parcel.destination_city}, {parcel.destination_country}</p></div><StatusBadge status={parcel.status}/></div>
    <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2"><div className="min-w-0"><dt className="text-xs text-muted-foreground">Expéditeur</dt><dd className="break-words">{parcel.sender_name} · {parcel.sender_phone}</dd></div><div className="min-w-0"><dt className="text-xs text-muted-foreground">Destinataire</dt><dd className="break-words">{parcel.recipient_name} · {parcel.recipient_phone}</dd></div><div className="min-w-0"><dt className="text-xs text-muted-foreground">Colis</dt><dd className="break-words">{formatWeight(parcel.weight_grams)} · {parcel.description}</dd></div><div className="min-w-0"><dt className="text-xs text-muted-foreground">Compte · date</dt><dd className="break-all">{parcel.user_email ?? 'Compte supprimé'} · {parcel.created_at.slice(0, 10)}</dd></div></dl>
    <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><label className="block text-sm">Devis (FCFA)<input className="form-input mt-1" type="number" min={100} step={1} inputMode="numeric" value={quote} onChange={e => setQuote(e.target.value)} placeholder="Ex. : 5000"/></label><label className="block text-sm">Statut<select className="form-input mt-1" value={status} onChange={e => setStatus(e.target.value as ParcelStatus)}>{parcelStatuses.map(s => <option key={s} value={s}>{parcelStatusLabels[s]}</option>)}</select></label><label className="block text-sm sm:col-span-2">Message au client (facultatif)<textarea className="form-input mt-1 h-20" maxLength={500} value={note} onChange={e => setNote(e.target.value)}/></label></div>
    <div className="mt-3 flex flex-wrap items-center gap-3"><Button size="sm" disabled={busy} onClick={() => void save()}><Save/>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>{parcel.quote_amount != null && <span className="text-sm text-muted-foreground">Devis actuel : {formatMoney(parcel.quote_amount)}</span>}{message && <span role={message.error ? 'alert' : 'status'} className={`text-sm ${message.error ? 'text-destructive' : 'text-success'}`}>{message.text}</span>}</div>
  </article>
}

/** Admin view of TOUT COLIS: set the quote, the status and a note for each request. */
export function AdminParcels() {
  const read = useServerFn(readAdminParcels)
  const [state, setState] = useState<{ loading: boolean; parcels: AdminParcel[]; error: string | null }>({ loading: true, parcels: [], error: null })
  const [filter, setFilter] = useState<ParcelStatus | 'all'>('all')
  const load = useCallback(async () => {
    try { const result = await read(); setState({ loading: false, parcels: result.parcels, error: result.error }) }
    catch { setState({ loading: false, parcels: [], error: 'Les expéditions sont momentanément indisponibles.' }) }
  }, [read])
  useEffect(() => { void load() }, [load])
  const shown = state.parcels.filter(p => filter === 'all' || p.status === filter)
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl">Expéditions TOUT COLIS</h2><p className="text-sm text-muted-foreground">Indiquez un devis pour l’envoyer au client. Aucun paiement en ligne n’est encaissé.</p></div><div className="flex items-center gap-2"><select className="form-input w-auto" aria-label="Filtrer par statut" value={filter} onChange={e => setFilter(e.target.value as ParcelStatus | 'all')}><option value="all">Tous les statuts</option>{parcelStatuses.map(s => <option key={s} value={s}>{parcelStatusLabels[s]}</option>)}</select><Button variant="outline" size="icon" aria-label="Actualiser les expéditions" onClick={() => void load()}><RefreshCw/></Button></div></div>
    {state.loading && <p role="status" className="text-sm text-muted-foreground">Chargement…</p>}
    {state.error && <p role="alert" className="notice">{state.error}</p>}
    {!state.loading && !state.error && !shown.length && <p className="text-sm text-muted-foreground">Aucune expédition {filter === 'all' ? 'pour le moment' : 'avec ce statut'}.</p>}
    {shown.map(parcel => <ParcelRow key={`${parcel.id}-${parcel.updated_at}`} parcel={parcel} onSaved={load}/>)}
  </section>
}
