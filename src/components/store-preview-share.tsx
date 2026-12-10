import { useEffect, useState } from 'react'
import { useServerFn } from '@tanstack/react-start'
import { Check, Copy, Link2 } from 'lucide-react'
import { Button } from './ui/button'
import { createPreviewShare, revokePreviewShare, syncPreviewShare } from '@/lib/store-preview-share.functions'

const when = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

/** Owner controls for the private share link; the link itself is only known at creation. */
export function StorePreviewShare({ storeId, revision }: { storeId: string; revision: number }) {
  const sync = useServerFn(syncPreviewShare)
  const create = useServerFn(createPreviewShare)
  const revoke = useServerFn(revokePreviewShare)
  const [state, setState] = useState<{ storeId: string; active: boolean; updatedAt: string | null; link: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    let live = true
    setError(''); setCopied(false)
    void sync({ data: { id: storeId } }).then(r => {
      if (!live) return
      if (r.error) { setError(r.error); return }
      setState(previous => ({ storeId, active: r.active, updatedAt: r.updatedAt, link: r.active && previous?.storeId === storeId ? previous.link : '' }))
    }).catch(() => { if (live) setError('Lien privé indisponible pour le moment. Réessayez.') })
    return () => { live = false }
  }, [storeId, revision, sync])
  const current = state?.storeId === storeId ? state : null
  async function run(action: 'create' | 'revoke') {
    setBusy(true); setError(''); setCopied(false)
    try {
      if (action === 'create') {
        const r = await create({ data: { id: storeId } })
        if (r.error || !r.token) setError(r.error ?? 'Lien non créé. Réessayez.')
        else setState({ storeId, active: true, updatedAt: r.updatedAt, link: `${window.location.origin}/apercu-partage/${r.token}` })
      } else {
        const r = await revoke({ data: { id: storeId } })
        if (r.error) setError(r.error)
        else setState({ storeId, active: false, updatedAt: null, link: '' })
      }
    } catch { setError('Action non confirmée. Actualisez votre aperçu avant de réessayer.') } finally { setBusy(false) }
  }
  return <section className="mb-8 rounded-md border border-border bg-card p-5" aria-labelledby="preview-share-title">
    <h2 id="preview-share-title" className="mb-2 flex items-center gap-2 text-xl"><Link2 className="size-5 text-primary"/>Lien privé à partager</h2>
    <p className="mb-4 max-w-2xl text-sm text-muted-foreground">Montrez cet aperçu à un proche ou à un associé sans rien publier : seules les personnes qui reçoivent le lien peuvent l’ouvrir, sans compte.</p>
    {error && <p role="alert" className="notice mb-4">{error}</p>}
    {!current ? !error && <p role="status" className="text-sm">Vérification du lien…</p> : !current.active ? <Button disabled={busy} onClick={() => void run('create')}>Créer un lien privé</Button> : <>
      <p className="mb-4 text-sm" role="status">Lien actif{current.updatedAt ? ` · aperçu mis à jour le ${when(current.updatedAt)}` : ''}. Il se met à jour chaque fois que vous ouvrez cette page.</p>
      {current.link ? <div className="mb-4 flex flex-col gap-2 sm:flex-row"><input className="form-input min-w-0 flex-1" readOnly value={current.link} aria-label="Lien privé de mon aperçu" onFocus={event => event.currentTarget.select()}/><Button disabled={busy} onClick={() => { void navigator.clipboard.writeText(current.link).then(() => setCopied(true)).catch(() => setError('Copie impossible : sélectionnez le lien et copiez-le manuellement.')) }}>{copied ? <Check/> : <Copy/>}{copied ? 'Lien copié' : 'Copier le lien'}</Button></div> : <p className="mb-4 text-sm text-muted-foreground">Par sécurité, le lien n’est affiché qu’au moment de sa création. Si vous l’avez perdu, créez-en un nouveau.</p>}
      {current.link && <p className="mb-4 text-sm text-muted-foreground">Copiez-le maintenant : il ne sera plus affiché après avoir quitté cette page.</p>}
      <div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy} onClick={() => { if (window.confirm('Créer un nouveau lien ? L’ancien lien cessera de fonctionner.')) void run('create') }}>Créer un nouveau lien</Button><Button variant="outline" disabled={busy} onClick={() => { if (window.confirm('Désactiver le lien ? Les personnes qui l’ont reçu ne pourront plus voir votre aperçu.')) void run('revoke') }}>Désactiver le lien</Button></div>
    </>}
  </section>
}
