import { z } from 'zod'

const fields = {
  name: z.string().trim().min(2).max(60),
  city: z.string().trim().min(2).max(60),
  route: z.string().trim().max(80),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(10).max(600),
}

/** Contenu d'un témoignage saisi par un administrateur ; il reste non publié tant qu'il n'est pas publié explicitement. */
export const reviewInput = z.object(fields).strict()

/** Modification : contenu et/ou publication ; au moins un champ. */
export const adminReviewUpdate = z.object({
  name: fields.name.optional(),
  city: fields.city.optional(),
  route: fields.route.optional(),
  rating: fields.rating.optional(),
  text: fields.text.optional(),
  published: z.boolean().optional(),
}).strict().refine(value => Object.values(value).some(item => item !== undefined), 'Aucune modification fournie.')

/** Témoignage tel que le voit le public. */
export const reviewSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  route: z.string().nullish(),
  rating: z.number().int().min(1).max(5),
  text: z.string(),
})
export const adminReviewSchema = reviewSchema.extend({
  published: z.union([z.boolean(), z.number()]).transform(Boolean),
  created_at: z.string(),
  updated_at: z.string(),
})

export type ReviewInput = z.infer<typeof reviewInput>
export type ParcelReview = z.infer<typeof reviewSchema>
export type AdminParcelReview = z.infer<typeof adminReviewSchema>
