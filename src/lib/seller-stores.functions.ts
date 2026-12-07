import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { d1Request, requireD1Session, D1AccessError } from './d1-session.server'
import { d1Identifier, sellerStoreSchema } from './d1-products-schema'
import { storeApplicationInput } from './seller-stores-schema'
import { d1BaseUrl, storeSchema } from './d1-schema'

const ownedStores = async (token: string) => z.object({ stores: z.array(sellerStoreSchema) }).parse(await d1Request('/me/stores', token)).stores
const errorMessage = (e: unknown) => e instanceof D1AccessError ? e.message : 'Impossible de vérifier votre boutique. Veuillez réessayer.'

export const createSellerStore = createServerFn({ method: 'POST' })
  .inputValidator(input => storeApplicationInput.parse(input))
  .handler(async ({ data }) => {
    try {
      const { token, user } = await requireD1Session()
      const result = z.object({ id: d1Identifier }).parse(await d1Request('/stores', token, 'POST', { ...data, contact_email: user.email }))
      const store = (await ownedStores(token)).find(s => s.id === result.id)
      if (!store || store.name !== data.name || store.slug !== data.slug) {
        return { store: null, error: 'La demande a été envoyée, mais son enregistrement n’a pas pu être confirmé. Consultez Mes boutiques avant de réessayer.' }
      }
      return { store, error: null }
    } catch (e) {
      return { store: null, error: errorMessage(e) }
    }
  })

export const checkStoreDirectory = createServerFn({ method: 'GET' })
  .inputValidator(input => z.object({ id: d1Identifier }).strict().parse(input))
  .handler(async ({ data }) => {
    try {
      const { token } = await requireD1Session()
      const store = (await ownedStores(token)).find(s => s.id === data.id)
      if (!store) throw new D1AccessError(403, 'Vous ne gérez pas cette boutique.')
      const response = await fetch(`${d1BaseUrl}/stores`, { signal: AbortSignal.timeout(15000), cache: 'no-store' })
      if (!response.ok) throw new Error('Directory unavailable')
      const publicStores = z.object({ stores: z.array(storeSchema) }).parse(await response.json()).stores
      return { store, visible: publicStores.some(s => s.id === store.id), error: null }
    } catch (e) {
      return { store: null, visible: false, error: errorMessage(e) }
    }
  })