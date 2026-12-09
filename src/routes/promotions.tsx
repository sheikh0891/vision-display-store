import { createFileRoute } from '@tanstack/react-router'
import { PromotionsPage } from '@/components/promotions'
import { pageHead } from '@/lib/page-head'
export const Route = createFileRoute('/promotions')({ head: () => pageHead('Promotions — les bonnes affaires des boutiques', 'Retrouvez les prix barrés et les remises affichés par les boutiques de TOUT∞SUITE ANNONCES au Sénégal, en FCFA.'), component: PromotionsPage })
