import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useServerFn } from '@tanstack/react-start'
import { Eye, Package } from 'lucide-react'
import { Button } from './ui/button'
import { StorePreviewContent } from './store-preview-content'
import { readSharedPreview } from '@/lib/store-preview-share.functions'
import { previewTokenSchema, type PreviewSnapshot } from '@/lib/store-preview'

export function SharedStorePreview({ token }: { token: string }) {
  const read = useServerFn(readSharedPreview)
  const [result, setResult] = useState<{ preview: PreviewSnapshot | null; updatedAt: string | null; error: string | null } | null>(null)
  useEffect(() => {
    let live = true
    setResult(null)
    if (!previewTokenSchema.safeParse(token).success) { setResult({ preview: null, updatedAt: null, error: null }); return }
    void read({ data: { token } }).then(r => {
      if (!live) return
      setResult(r)
      if (r.preview) window.__lovableEvents?.track?.('project.store_preview_viewed', { source: 'shared_link', store_status: r.preview.store.status, product_count: r.preview.products.length, draft_count: r.preview.products.filter(p => p.status === 'draft').length })
    }).catch(() => { if (live) setResult({ preview: null, updatedAt: null, error: 'Aperçu indisponible pour le moment. Réessayez.' }) })
    return () => { live = false }
  }, [token, read])
  return <main className="container-site page-main">
    <header className="mb-6"><p className="eyebrow">APERÇU PRIVÉ · AVANT PUBLICATION</p><h1>Aperçu d’une boutique</h1></header>
    {!result ? <p role="status">Chargement de l’aperçu…</p> : result.error ? <p role="alert" className="notice">{result.error}</p> : !result.preview ? <div className="py-8"><h2 className="mb-3 text-2xl">Ce lien n’est plus valide.</h2><p className="mb-5 text-sm text-muted-foreground">Le vendeur l’a désactivé ou remplacé. Demandez-lui un nouveau lien.</p><Button asChild><Link to="/boutiques">Découvrir les boutiques</Link></Button></div> : <>
      <p className="notice mb-6 flex items-start gap-3"><Eye className="size-5 shrink-0"/><span>Aperçu privé partagé par le vendeur{result.updatedAt ? `, à jour au ${new Date(result.updatedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}` : ''}. Cette boutique et ces produits ne sont pas en vente ici : rien n’est publié par ce lien.</span></p>
      <StorePreviewContent snapshot={result.preview} productsTitle="Produits" empty={<div className="border-y border-border py-8"><Package className="mb-3 size-8 text-primary"/><h3 className="text-xl">Aucun produit pour le moment</h3></div>}/>
    </>}
  </main>
}
