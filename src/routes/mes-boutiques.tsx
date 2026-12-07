import { createFileRoute } from '@tanstack/react-router'
import { SellerStores } from '@/components/seller-stores'
import { pageHead } from '@/lib/page-head'

export const Route = createFileRoute('/mes-boutiques')({
  head: () => pageHead('Mes boutiques', 'Suivez la validation de votre boutique TOUT∞SUITE ANNONCES et vérifiez sa présence dans l’annuaire public au Sénégal.'),
  component: SellerStores,
})