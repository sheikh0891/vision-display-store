/**
 * Avis clients de la page Tout Colis.
 *
 * Pour afficher un vrai témoignage : remplacez le prénom, la ville, le trajet et le texte,
 * indiquez la note donnée par le client (1 à 5), puis passez `example` à `false`.
 * Tant que `example` vaut `true`, la carte porte la mention « Exemple » et n’affiche pas de note,
 * afin qu’aucun avis inventé ne soit présenté comme réel.
 */
export type ParcelReview = {
  name: string
  city: string
  route: string
  rating: 1 | 2 | 3 | 4 | 5
  text: string
  example: boolean
}

export const parcelReviews: ParcelReview[] = [
  { name: 'Prénom N.', city: 'Dakar', route: 'Dakar → Thiès', rating: 5, text: 'Emplacement pour un témoignage : ce que le client a envoyé et comment s’est passée la remise du colis.', example: true },
  { name: 'Prénom N.', city: 'Saint-Louis', route: 'Saint-Louis → Dakar', rating: 5, text: 'Emplacement pour un témoignage : la clarté du devis reçu en FCFA et le suivi avec la référence.', example: true },
  { name: 'Prénom N.', city: 'Paris', route: 'Dakar → Paris', rating: 5, text: 'Emplacement pour un témoignage : une expédition à l’international et l’arrivée chez le destinataire.', example: true },
]
