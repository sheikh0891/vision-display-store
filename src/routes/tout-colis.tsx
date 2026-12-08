import { createFileRoute } from '@tanstack/react-router'
import { ToutColisPage } from '@/components/tout-colis'
import { pageHead } from '@/lib/page-head'
export const Route = createFileRoute('/tout-colis')({ head: () => pageHead('TOUT COLIS — expédition et suivi de colis', 'Demandez un devis d’expédition au Sénégal ou à l’international avec TOUT COLIS, puis suivez votre colis avec sa référence.'), component: ToutColisPage })
