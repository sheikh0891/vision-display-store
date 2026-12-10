import { useEffect, useState } from 'react'
import { z } from 'zod'

const draftSchema = z.object({
  name: z.string().max(120),
  slug: z.string().max(64),
  description: z.string().max(2000),
  category: z.string().max(80),
}).strict()
export type StoreCreationDraft = z.infer<typeof draftSchema>
const emptyDraft: StoreCreationDraft = { name: '', slug: '', description: '', category: 'Mode' }
export const storeDraftKey = (userId: string) => `toutsuite-store-creation:${userId}`

export function useStoreCreationDraft(userId: string | undefined) {
  const [state, setState] = useState<{ owner: string | undefined; fields: StoreCreationDraft; status: 'empty' | 'saved' | 'restored' | 'error' | 'cleared' | 'clear-error'; ready: boolean }>({ owner: undefined, fields: emptyDraft, status: 'empty', ready: false })
  useEffect(() => {
    if (!userId) { setState({ owner: undefined, fields: emptyDraft, status: 'empty', ready: true }); return }
    try {
      const raw = localStorage.getItem(storeDraftKey(userId))
      const parsed = raw ? draftSchema.safeParse(JSON.parse(raw)) : null
      setState({ owner: userId, fields: parsed?.success ? parsed.data : emptyDraft, status: parsed?.success ? 'restored' : 'empty', ready: true })
    } catch {
      setState({ owner: userId, fields: emptyDraft, status: 'error', ready: true })
    }
  }, [userId])
  const ready = state.ready && state.owner === userId
  const fields = ready ? state.fields : emptyDraft
  const update = (field: keyof StoreCreationDraft, value: string) => {
    if (!userId || !ready) return
    const next = { ...fields, [field]: value }
    try {
      localStorage.setItem(storeDraftKey(userId), JSON.stringify(next))
      setState({ owner: userId, fields: next, status: 'saved', ready: true })
    } catch {
      setState({ owner: userId, fields: next, status: 'error', ready: true })
    }
  }
  // Clear after confirmed creation or the user's explicit reset confirmation.
  const clear = () => {
    if (!userId || !ready) return false
    try {
      localStorage.removeItem(storeDraftKey(userId))
      setState({ owner: userId, fields: emptyDraft, status: 'cleared', ready: true })
      return true
    } catch {
      setState(previous => ({ ...previous, status: 'clear-error' }))
      return false
    }
  }
  return { fields, ready, status: ready ? state.status : 'empty', update, clear }
}