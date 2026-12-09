import { createFileRoute } from '@tanstack/react-router'
import { StoreOnboarding } from '@/components/seller-stores'
import { pageHead } from '@/lib/page-head'
export const Route = createFileRoute('/creer-boutique')({
 head: () => pageHead('Créer ma boutique gratuitement', 'Créez gratuitement votre boutique sur TOUT∞SUITE ANNONCES au Sénégal, sans abonnement ni paiement.'),
 // Les anciens liens avec ?formule= restent valides, mais toute création est désormais gratuite.
 validateSearch: (search: Record<string, unknown>): { formule?: string } => typeof search['formule'] === 'string' ? { formule: search['formule'] } : {},
 component: Page,
})
function Page() { return <StoreOnboarding/> }
