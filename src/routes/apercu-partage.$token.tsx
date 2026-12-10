import { createFileRoute } from '@tanstack/react-router'
import { SharedStorePreview } from '@/components/shared-store-preview'
import { pageHead } from '@/lib/page-head'

const head = pageHead('Aperçu privé d’une boutique', 'Aperçu privé d’une boutique TOUT∞SUITE ANNONCES et de ses produits, partagé par le vendeur avant leur publication.')
export const Route = createFileRoute('/apercu-partage/$token')({
  // The secret link must never reach search engines or the sites this page links to.
  head: () => ({ meta: [...head.meta, { name: 'robots', content: 'noindex, nofollow' }, { name: 'referrer', content: 'no-referrer' }] }),
  component: Page,
})
function Page() { const { token } = Route.useParams(); return <SharedStorePreview token={token}/> }
