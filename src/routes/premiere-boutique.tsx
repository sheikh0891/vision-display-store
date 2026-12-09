import { createFileRoute } from '@tanstack/react-router'
import { StoreLaunchGuide } from '@/components/store-launch-guide'
import { pageHead } from '@/lib/page-head'

export const Route = createFileRoute('/premiere-boutique')({
  head: () => pageHead('Ma première boutique — parcours guidé', 'Créez gratuitement votre boutique TOUT∞SUITE ANNONCES, suivez sa validation et publiez vos produits pour rejoindre la galerie des entrepreneurs.'),
  component: StoreLaunchGuide,
})
