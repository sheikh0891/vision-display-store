import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { storeDraftKey, useStoreCreationDraft } from '@/lib/store-creation-draft'

beforeEach(() => { vi.restoreAllMocks(); localStorage.clear() })
describe('reprise de la création de boutique', () => {
  it('restores incomplete fields after leaving and returning without submitting a request', () => {
    const first = renderHook(() => useStoreCreationDraft('seller-a'))
    act(() => first.result.current.update('name', 'Ma boutique'))
    act(() => first.result.current.update('slug', 'mon-adresse'))
    act(() => first.result.current.update('description', 'Début'))
    act(() => first.result.current.update('category', 'Beauté'))
    first.unmount()
    const resumed = renderHook(() => useStoreCreationDraft('seller-a'))
    expect(resumed.result.current.fields).toEqual({ name: 'Ma boutique', slug: 'mon-adresse', description: 'Début', category: 'Beauté' })
    expect(resumed.result.current.status).toBe('restored')
  })
  it('isolates drafts by account and hides them after sign-out', () => {
    const hook = renderHook(({ userId }: { userId: string | undefined }) => useStoreCreationDraft(userId), { initialProps: { userId: 'seller-a' as string | undefined } })
    act(() => hook.result.current.update('name', 'Boutique A'))
    hook.rerender({ userId: 'seller-b' })
    expect(hook.result.current.fields.name).toBe('')
    act(() => hook.result.current.update('name', 'Boutique B'))
    hook.rerender({ userId: undefined })
    expect(hook.result.current.fields.name).toBe('')
    hook.rerender({ userId: 'seller-a' })
    expect(hook.result.current.fields.name).toBe('Boutique A')
  })
  it('clears only the current account draft when creation is confirmed', () => {
    localStorage.setItem(storeDraftKey('seller-b'), 'other draft')
    const hook = renderHook(() => useStoreCreationDraft('seller-a'))
    act(() => hook.result.current.update('name', 'Boutique A'))
    expect(localStorage.getItem(storeDraftKey('seller-a'))).not.toBeNull()
    act(() => hook.result.current.clear())
    expect(localStorage.getItem(storeDraftKey('seller-a'))).toBeNull()
    expect(localStorage.getItem(storeDraftKey('seller-b'))).toBe('other draft')
  })
  it('preserves typed fields without falsely reporting a save when storage fails', () => {
    const hook = renderHook(() => useStoreCreationDraft('seller-a'))
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable') })
    act(() => hook.result.current.update('name', 'Ma boutique'))
    expect(hook.result.current.fields.name).toBe('Ma boutique')
    expect(hook.result.current.status).toBe('error')
  })
  it('ignores damaged or incompatible stored drafts', () => {
    localStorage.setItem(storeDraftKey('seller-a'), JSON.stringify({ name: 42, status: 'active' }))
    const hook = renderHook(() => useStoreCreationDraft('seller-a'))
    expect(hook.result.current.fields.name).toBe('')
    expect(hook.result.current.status).toBe('empty')
  })
})