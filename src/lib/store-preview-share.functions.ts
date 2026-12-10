import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { d1Request, requireD1Session, D1AccessError } from './d1-session.server'
import { d1Identifier, sellerProductSchema, sellerStoreSchema } from './d1-products-schema'
import { hashPreviewToken, newPreviewToken, previewSnapshot, previewSnapshotSchema, previewTokenSchema, type PreviewSnapshot } from './store-preview'

const storeInput = (input: unknown) => z.object({ id: d1Identifier }).strict().parse(input)
const message = (e: unknown) => e instanceof D1AccessError ? e.message : 'Lien privé indisponible pour le moment. Réessayez.'
const admin = async () => (await import('@/integrations/supabase/client.server')).supabaseAdmin

/** The signed-in seller must manage the store; the copy is rebuilt from their own private reads. */
async function ownedSnapshot(storeId: string) {
  const { token, user } = await requireD1Session()
  const store = z.object({ stores: z.array(sellerStoreSchema) }).parse(await d1Request('/me/stores', token)).stores.find(s => s.id === storeId)
  if (!store) throw new D1AccessError(403, 'Vous ne gérez pas cette boutique.')
  const products = z.object({ products: z.array(sellerProductSchema) }).parse(await d1Request('/my/products', token)).products
  return { ownerId: String(user.id), snapshot: JSON.parse(JSON.stringify(previewSnapshot(store, products))) as PreviewSnapshot }
}

/** Tells the owner whether a link exists and brings its copy up to date. */
export const syncPreviewShare = createServerFn({ method: 'POST' }).inputValidator(storeInput).handler(async ({ data }) => {
  try {
    const { ownerId, snapshot } = await ownedSnapshot(data.id)
    const { data: row, error } = await (await admin()).from('store_preview_links').update({ owner_id: ownerId, snapshot, updated_at: new Date().toISOString() }).eq('store_id', data.id).select('updated_at').maybeSingle()
    if (error) throw new Error(error.message)
    return { active: !!row, updatedAt: row?.updated_at ?? null, error: null }
  } catch (e) { return { active: false, updatedAt: null, error: message(e) } }
})

/** Creates the link, or replaces it: the previous link stops working at once. */
export const createPreviewShare = createServerFn({ method: 'POST' }).inputValidator(storeInput).handler(async ({ data }) => {
  try {
    const { ownerId, snapshot } = await ownedSnapshot(data.id)
    const token = newPreviewToken()
    const now = new Date().toISOString()
    const { error } = await (await admin()).from('store_preview_links').upsert({ store_id: data.id, owner_id: ownerId, token_hash: await hashPreviewToken(token), snapshot, created_at: now, updated_at: now })
    if (error) throw new Error(error.message)
    return { token, updatedAt: now, error: null }
  } catch (e) { return { token: null, updatedAt: null, error: message(e) } }
})

export const revokePreviewShare = createServerFn({ method: 'POST' }).inputValidator(storeInput).handler(async ({ data }) => {
  try {
    await ownedSnapshot(data.id)
    const { error } = await (await admin()).from('store_preview_links').delete().eq('store_id', data.id)
    if (error) throw new Error(error.message)
    return { error: null }
  } catch (e) { return { error: message(e) } }
})

/** Public read: the secret link is the only key, and only the stored copy is returned. */
export const readSharedPreview = createServerFn({ method: 'GET' }).inputValidator(input => z.object({ token: previewTokenSchema }).strict().parse(input)).handler(async ({ data }) => {
  try {
    const { data: row, error } = await (await admin()).from('store_preview_links').select('snapshot, updated_at').eq('token_hash', await hashPreviewToken(data.token)).maybeSingle()
    if (error) throw new Error(error.message)
    if (!row) return { preview: null, updatedAt: null, error: null }
    return { preview: previewSnapshotSchema.parse(row.snapshot), updatedAt: row.updated_at, error: null }
  } catch { return { preview: null, updatedAt: null, error: 'Aperçu indisponible pour le moment. Réessayez.' } }
})
