import { createFileRoute } from '@tanstack/react-router'
import { StorePreview } from '@/components/store-preview'
import { pageHead } from '@/lib/page-head'

export const Route = createFileRoute('/apercu-boutique')({
  head: () => ({ ...pageHead('Aperçu privé de ma boutique', 'Prévisualisez votre boutique TOUT∞SUITE ANNONCES et ses produits avant leur publication dans la galerie.'), meta: [...pageHead('Aperçu privé de ma boutique', 'Prévisualisez votre boutique TOUT∞SUITE ANNONCES et ses produits avant leur publication dans la galerie.').meta, { name: 'robots', content: 'noindex, nofollow' }] }),
  validateSearch: (search: Record<string, unknown>): { id: string } => ({ id: typeof search['id'] === 'string' ? search['id'] : '' }),
  component: Page,
})
function Page() { const { id } = Route.useSearch(); return <StorePreview requestedId={id}/> }