import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const state = { result: null }
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => { const c = { inputValidator: () => c, handler: () => c }; return c },
  useServerFn: (fn) => fn,
}))
vi.mock('@tanstack/react-router', () => ({ Link: ({ children, to, params, onClick }) => <a href={to.replace('$id', params?.id ?? '')} onClick={e => { e.preventDefault(); onClick?.() }}>{children}</a> }))
vi.mock('@/lib/d1-products.functions', () => ({ readSellerStores: async () => state.result }))
import { StoreApprovalNotice } from '@/components/store-approval-notice'

const store = (id, status) => ({ id, name: `Boutique ${id}`, slug: id, status })
const settle = () => new Promise(resolve => setTimeout(resolve, 20))

describe('notification de validation de boutique', () => {
  beforeEach(() => localStorage.clear())
  it('notifies the seller of a validated store with a direct link to its page', async () => {
    state.result = { stores: [store('s1', 'active')], error: null }
    render(<StoreApprovalNotice userId="seller" />)
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Boutique s1'))
    expect(screen.getByText('Voir ma boutique').closest('a').getAttribute('href')).toBe('/boutique/s1')
  })
  it('stays silent for pending and suspended stores', async () => {
    state.result = { stores: [store('s1', 'pending'), store('s2', 'suspended')], error: null }
    render(<StoreApprovalNotice userId="seller" />)
    await settle()
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('is shown once: closing it keeps it closed on the next visit', async () => {
    state.result = { stores: [store('s1', 'active')], error: null }
    const first = render(<StoreApprovalNotice userId="seller" />)
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy())
    fireEvent.click(screen.getByLabelText('Fermer la notification de Boutique s1'))
    expect(screen.queryByRole('status')).toBeNull()
    first.unmount()
    render(<StoreApprovalNotice userId="seller" />)
    await settle()
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('shows nothing to a visitor or when the stores cannot be read', async () => {
    state.result = { stores: [store('s1', 'active')], error: null }
    render(<StoreApprovalNotice userId={undefined} />)
    await settle()
    expect(screen.queryByRole('status')).toBeNull()
    state.result = { stores: [], error: 'Indisponible' }
    render(<StoreApprovalNotice userId="seller" />)
    await settle()
    expect(screen.queryByRole('status')).toBeNull()
  })
})