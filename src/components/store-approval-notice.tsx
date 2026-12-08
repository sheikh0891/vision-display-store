import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { ArrowRight, CheckCircle2, X } from 'lucide-react'
import { Button } from './ui/button'
import { readSellerStores } from '@/lib/d1-products.functions'
import type { SellerStore } from '@/lib/d1-products-schema'

const storageKey = (userId: string) => `toutsuite-store-approvals:${userId}`

/** Validated stores the seller has not yet been told about. */
export function unseenApprovals(stores: SellerStore[], acknowledged: string[]) {
  return stores.filter(s => s.status === 'active' && !acknowledged.includes(s.id))
}
function readAcknowledged(userId: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) ?? '[]')
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
  } catch { return [] }
}

/** Tells a signed-in seller, once per store, that the administration validated it. */
export function StoreApprovalNotice({ userId }: { userId: string | undefined }) {
  const read = useServerFn(readSellerStores)
  const [stores, setStores] = useState<SellerStore[]>([])
  useEffect(() => {
    let active = true
    setStores([])
    if (!userId) return
    // Status comes from the owner-scoped read; a failed read shows nothing rather than a guess.
    void read().then(r => { if (active && !r.error) setStores(unseenApprovals(r.stores, readAcknowledged(userId))) }).catch(() => {})
    return () => { active = false }
  }, [userId, read])
  if (!userId || !stores.length) return null
  const acknowledge = (id: string) => {
    try { localStorage.setItem(storageKey(userId), JSON.stringify([...new Set([...readAcknowledged(userId), id])])) } catch { /* private mode: the notice simply returns next visit */ }
    setStores(current => current.filter(s => s.id !== id))
  }
  return <div className="container-site my-3 space-y-2">{stores.map(store => <div key={store.id} role="status" className="notice grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true"/>
    <div className="min-w-0"><p className="break-words font-semibold">Votre boutique « {store.name} » est validée et visible dans l’annuaire.</p><Link to="/boutique/$id" params={{ id: store.id }} onClick={() => acknowledge(store.id)} className="mt-1 inline-flex items-center gap-1 font-semibold underline">Voir ma boutique <ArrowRight className="size-3.5"/></Link></div>
    <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Fermer la notification de ${store.name}`} onClick={() => acknowledge(store.id)}><X/></Button>
  </div>)}</div>
}