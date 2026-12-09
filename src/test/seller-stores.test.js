import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ signedIn: true, stores: [], request: vi.fn(), fetch: vi.fn() }))
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => { const chain = { inputValidator: () => chain, handler: fn => fn }; return chain } }))
vi.mock('@/lib/d1-session.server', () => {
  class D1AccessError extends Error { constructor(status, message) { super(message); this.status = status } }
  return { D1AccessError, d1Request: (...args) => state.request(...args), requireD1Session: async () => { if (!state.signedIn) throw new D1AccessError(401, 'Connexion requise.'); return { token: 'test-session', user: { id: 'seller', email: 'seller@example.org' } } } }
})
import { createSellerStore, checkStoreDirectory } from '@/lib/seller-stores.functions'
import { storeApplicationInput } from '@/lib/seller-stores-schema'

const application = { name: 'Boutique Test', slug: 'boutique-test', description: 'Produits du vendeur', category: 'Mode' }
const store = { id: 'store-test', name: application.name, slug: application.slug, status: 'pending' }
beforeEach(() => {
  state.signedIn = true; state.stores = [store]
  state.request.mockReset().mockImplementation(async path => path === '/stores' ? { id: store.id } : { stores: state.stores })
  state.fetch.mockReset().mockResolvedValue(new Response(JSON.stringify({ stores: [] }), { status: 200 }))
  vi.stubGlobal('fetch', state.fetch)
})
describe('parcours boutique vendeur', () => {
  it('requires a session before creating a store', async () => {
    state.signedIn = false
    expect(await createSellerStore({ data: application })).toMatchObject({ store: null, error: 'Connexion requise.' })
    expect(state.request).not.toHaveBeenCalled()
  })
  it('confirms a saved pending application without forcing publication or charging', async () => {
    expect(await createSellerStore({ data: application })).toMatchObject({ store: { status: 'pending' }, error: null })
    expect(state.request).toHaveBeenCalledWith('/stores', 'test-session', 'POST', { ...application, contact_email: 'seller@example.org' })
  })
  it('never reports success without owner-scoped persistence readback', async () => {
    state.stores = []
    expect(await createSellerStore({ data: application })).toMatchObject({ store: null, error: expect.any(String) })
  })
  it('rejects an arbitrary publication status in application data', () => {
    expect(storeApplicationInput.safeParse({ ...application, status: 'active' }).success).toBe(false)
  })
  it('rejects paid plans, prices and payment fields from store creation', () => {
    expect(storeApplicationInput.safeParse({ ...application, plan: 'premium', price: 20000, payment: true }).success).toBe(false)
  })
  it('refuses checking another seller’s store', async () => {
    expect(await checkStoreDirectory({ data: { id: 'other-store' } })).toMatchObject({ visible: false, error: 'Vous ne gérez pas cette boutique.' })
    expect(state.fetch).not.toHaveBeenCalled()
  })
  it('does not claim visibility based on active status alone', async () => {
    state.stores = [{ ...store, status: 'active' }]
    expect(await checkStoreDirectory({ data: { id: store.id } })).toMatchObject({ visible: false, error: null })
  })
  it('confirms visibility only for the exact store found in the public directory', async () => {
    state.stores = [{ ...store, status: 'active' }]
    state.fetch.mockResolvedValue(new Response(JSON.stringify({ stores: [store] })))
    expect(await checkStoreDirectory({ data: { id: store.id } })).toMatchObject({ visible: true, error: null })
  })
  it('keeps a public read failure distinct from an absent store', async () => {
    state.fetch.mockResolvedValue(new Response('{}', { status: 503 }))
    expect(await checkStoreDirectory({ data: { id: store.id } })).toMatchObject({ visible: false, error: expect.any(String) })
  })
})