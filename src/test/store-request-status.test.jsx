import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

const state = { result: null }
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => { const c = { inputValidator: () => c, handler: () => c }; return c },
  useServerFn: (fn) => fn,
}))
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to, params }) => <a href={to.replace('$id', params?.id ?? '')}>{children}</a> }))
vi.mock('@/lib/d1-products.functions', () => ({ readSellerStores: async () => state.result }))
import { StoreRequestsPanel, storeRequestSteps, formatRequestDate } from '@/components/store-request-status'
import { sellerStoreSchema } from '@/lib/d1-products-schema'
import { adminStoreUpdateSchema } from '@/lib/admin-schema'

const store = (id, status) => ({ id, name: `Boutique ${id}`, slug: id, status, created_at: '2026-12-09 10:00:00', updated_at: '2026-12-10 08:00:00' })
const states = status => storeRequestSteps(status).map(step => step.state)

describe('suivi de la demande de boutique', () => {
  it('shows a pending request as under review, with no decision yet', () => {
    expect(states('pending')).toEqual(['done', 'current', 'upcoming'])
  })
  it('shows a validated store as fully completed', () => {
    expect(states('active')).toEqual(['done', 'done', 'done'])
    expect(storeRequestSteps('active')[2].title).toBe('Boutique validée')
  })
  it('shows a refused request as refused, distinct from a suspension', () => {
    expect(states('rejected')).toEqual(['done', 'done', 'refused'])
    expect(storeRequestSteps('rejected')[2].title).toBe('Demande refusée')
    expect(storeRequestSteps('suspended')[2].title).toBe('Boutique suspendue')
  })
  it('accepts the refused status from the account read and the admin decision', () => {
    expect(sellerStoreSchema.safeParse({ id: 's1', name: 'B', slug: 'b', status: 'rejected' }).success).toBe(true)
    expect(adminStoreUpdateSchema.safeParse({ id: 's1', status: 'rejected' }).success).toBe(true)
    expect(adminStoreUpdateSchema.safeParse({ id: 's1', status: 'approved' }).success).toBe(false)
  })
  it('formats database dates in French and ignores invalid ones', () => {
    expect(formatRequestDate('2026-12-09 10:00:00')).toBe('9 décembre 2026')
    expect(formatRequestDate('n/a')).toBe('')
  })
  it('lists each request in the account with its status and the link to a validated store', async () => {
    state.result = { stores: [store('s1', 'active'), store('s2', 'rejected'), store('s3', 'pending')], error: null }
    render(<StoreRequestsPanel />)
    await waitFor(() => expect(screen.getByText('Boutique s1')).toBeTruthy())
    expect(screen.getByText('Ouvrir ma boutique').closest('a').getAttribute('href')).toBe('/boutique/s1')
    expect(screen.getByText('Refusée')).toBeTruthy()
    expect(screen.getByText('En attente de validation')).toBeTruthy()
  })
  it('never shows a status when the account read fails', async () => {
    state.result = { stores: [], error: 'Indisponible' }
    render(<StoreRequestsPanel />)
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    expect(screen.queryByText('Validée')).toBeNull()
  })
})
