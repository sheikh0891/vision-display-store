import { createFileRoute } from '@tanstack/react-router'
import { StoreOnboarding } from '@/components/seller-stores'
import { pageHead } from '@/lib/page-head'
export const Route = createFileRoute('/creer-boutique')({
 head: () => pageHead('Créer ma boutique', 'Créer ma boutique sur TOUT∞SUITE ANNONCES au Sénégal. Découvrez nos boutiques et produits en FCFA.'),
 validateSearch: (search: Record<string, unknown>): { formule?: string } => typeof search['formule'] === 'string' ? { formule: search['formule'] } : {},
 component: Page,
})
function Page() { const { formule } = Route.useSearch(); return <StoreOnboarding formula={formule ?? 'pro'}/> }
