import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check, RefreshCw, Store } from 'lucide-react'
import { Button } from './ui/button'
import { useMarket } from '@/lib/market-context'
import { useD1Catalog } from '@/lib/d1-catalog'
import { readSellerStores } from '@/lib/d1-products.functions'
import type { SellerStore } from '@/lib/d1-products-schema'
import { storeLaunchProgress } from '@/lib/store-launch'

export function StoreLaunchGuide() {
  const { favoriteState, shops, products } = useMarket()
  const { error: catalogError } = useD1Catalog()
  const read = useServerFn(readSellerStores)
  const cache = useQueryClient()
  const [stores, setStores] = useState<SellerStore[]>([])
  const [selected, setSelected] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const userId = favoriteState.user?.id
  useEffect(() => {
    let active = true
    setStores([]); setSelected(''); setError(null)
    if (!userId) return
    setLoading(true)
    void read().then(result => { if (active) { setStores(result.stores); setError(result.error) } }).catch(() => { if (active) setError('Impossible de vérifier vos boutiques. Réessayez avant de continuer.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId, read])
  const refresh = async () => {
    setLoading(true); setError(null)
    try { const result = await read(); setStores(result.stores); setError(result.error); await cache.invalidateQueries({ queryKey: ['d1-catalog'] }) }
    catch { setError('La progression n’a pas pu être vérifiée. Réessayez.') }
    finally { setLoading(false) }
  }
  const store = stores.find(item => item.id === selected) ?? stores[0]
  const progress = storeLaunchProgress(store, catalogError ? [] : shops, catalogError ? [] : products)
  const completed = [progress.requested, progress.publicStore, progress.productCount > 0, progress.inGallery]
  const current = completed.findIndex(done => !done)
  const steps = [
    { title: 'Créer votre boutique gratuitement', text: 'Connectez-vous, puis renseignez le nom, la catégorie et la description de votre activité. Envoyez votre demande : aucun paiement n’est requis.', action: 'Créer ma boutique', to: '/creer-boutique' as const },
    { title: 'Faire valider votre demande', text: store?.status === 'rejected' ? 'Votre demande a été refusée. Consultez son suivi et contactez-nous avant de continuer.' : store?.status === 'suspended' ? 'La boutique est suspendue. Une réactivation administrative est nécessaire.' : progress.publicStore ? 'Votre boutique est validée et sa présence dans l’annuaire public est confirmée.' : 'L’administration examine votre demande. Suivez sa décision dans Mes boutiques ; seule une boutique validée peut apparaître dans la galerie.', action: 'Suivre ma demande', to: '/mes-boutiques' as const },
    { title: 'Publier votre premier produit', text: 'Dans Mes produits, sélectionnez cette boutique et ajoutez un produit : nom, prix en FCFA, stock et photos. Choisissez « Publié », puis enregistrez. Un brouillon reste privé.', action: 'Ajouter mes produits', to: '/mes-produits' as const },
    { title: 'Découvrir votre vitrine', text: progress.inGallery ? `${store?.name ?? 'Votre boutique'} apparaît dans la galerie avec ses produits publiés.` : progress.productCount > 0 ? 'Vos produits sont publics. La galerie présente jusqu’à six boutiques, classées par nombre de produits : votre boutique reste accessible dans l’annuaire même si elle n’est pas dans cette sélection.' : 'Après validation de la boutique et publication de vos produits, actualisez ce parcours pour vérifier votre présence. La galerie présente jusqu’à six boutiques avec leurs produits.', action: 'Voir la galerie', to: '/boutiques' as const },
  ]
  return <main className="container-site page-main">
    <header className="mb-7 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div className="min-w-0"><p className="eyebrow">VOTRE PREMIÈRE VITRINE</p><h1>De votre idée à votre boutique</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">Créez votre boutique, faites-la valider et publiez vos premiers produits. La création et la validation sont gratuites : 0 FCFA.</p></div><Button variant="outline" size="icon" aria-label="Actualiser ma progression" disabled={!userId || loading} onClick={() => void refresh()}><RefreshCw/></Button></header>
    {!userId && !favoriteState.loading && <div className="notice mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><p>Connectez-vous pour suivre votre progression et retrouver vos boutiques.</p><Button asChild><Link to="/mon-compte">Me connecter <ArrowRight/></Link></Button></div>}
    {(loading || favoriteState.loading) && <p role="status" className="mb-5">Vérification de votre progression…</p>}
    {(error || catalogError) && <p role="alert" className="notice mb-6">{error || catalogError} La présence publique ne peut pas être confirmée actuellement.</p>}
    {store && <div className="mb-6 grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center"><Store className="size-5 text-primary"/><label className="min-w-0 text-sm">Boutique à accompagner<select value={store.id} onChange={e => setSelected(e.target.value)} className="form-input mt-2">{stores.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>}
    {store && <Button asChild variant="outline" className="mb-6"><Link to="/apercu-boutique" search={{ id: store.id }}>Aperçu privé de ma boutique <ArrowRight/></Link></Button>}
    <ol className="store-launch-steps" aria-label="Étapes de publication de votre boutique">{steps.map((step, index) => <li key={step.title} aria-current={index === current ? 'step' : undefined} className={completed[index] ? 'launch-done' : ''}>
      <span className="store-launch-number" aria-hidden="true">{completed[index] ? <Check/> : index + 1}</span>
      <div className="min-w-0"><p className="store-launch-label">{completed[index] ? 'Confirmé' : index === current ? 'Prochaine étape' : 'À venir'}</p><h2>{step.title}</h2><p>{step.text}</p>
        <Button asChild variant={index === current ? 'default' : 'outline'} className="mt-4"><Link to={step.to} {...(step.to === '/boutiques' ? { hash: 'galerie-entrepreneurs' } : {})}>{step.action}<ArrowRight/></Link></Button>
      </div>
    </li>)}</ol>
  </main>
}
