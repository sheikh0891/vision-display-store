import { createFileRoute } from '@tanstack/react-router'
import { StoreCreationConfirmation } from '@/components/store-creation-confirmation'
import { pageHead } from '@/lib/page-head'

export const Route = createFileRoute('/confirmation-boutique')({
  head: () => pageHead('Confirmation de création de boutique', 'Consultez la confirmation et les prochaines étapes de votre demande de boutique gratuite sur TOUT∞SUITE ANNONCES.'),
  validateSearch: (search: Record<string, unknown>): { id?: string } => typeof search['id'] === 'string' ? { id: search['id'] } : {},
  component: Page,
})

function Page() {
  const { id } = Route.useSearch()
  return <StoreCreationConfirmation {...(id === undefined ? {} : { id })}/>
}
