import { useSyncExternalStore } from 'react'
import type { Product } from './catalog'
import { isPromotion } from './promotions'

/** Inscription à l'alerte promotions, propre à l'appareil : aucune donnée personnelle n'est collectée. */
export type PromotionAlert = { subscribed: boolean; seen: string[]; /** Notifications du navigateur réellement acceptées sur cet appareil. */ push?: boolean }

const KEY = 'toutsuite-promo-alert'
const EVENT = 'toutsuite-promo-alert'
const OFF: PromotionAlert = { subscribed: false, seen: [] }
const MAX_SEEN = 500

const promotionIds = (products: Product[]) => products.filter(isPromotion).map(product => product.id)
const remember = (seen: string[], ids: string[]) => [...new Set([...seen, ...ids])].slice(-MAX_SEEN)

/** S'inscrire marque les offres déjà en ligne comme connues : seules les suivantes déclenchent l'alerte. */
export const subscribeAlert = (products: Product[]): PromotionAlert => ({ subscribed: true, seen: remember([], promotionIds(products)) })

/** Promotions parues depuis l'inscription ou la dernière alerte lue ; rien sans inscription. */
export const newPromotions = (products: Product[], alert: PromotionAlert) =>
  alert.subscribed ? products.filter(isPromotion).filter(product => !alert.seen.includes(product.id)) : []

/** Une alerte lue ne revient pas pour les mêmes offres. */
export const acknowledgeAlert = (products: Product[], alert: PromotionAlert): PromotionAlert =>
  ({ ...alert, seen: remember(alert.seen, promotionIds(products)) })

export function parseAlert(raw: string | null): PromotionAlert {
  if (!raw) return OFF
  try {
    const value = JSON.parse(raw) as { subscribed?: unknown; seen?: unknown }
    if (value.subscribed !== true) return OFF
    return { subscribed: true, seen: Array.isArray(value.seen) ? value.seen.filter((id): id is string => typeof id === 'string') : [], push: (value as { push?: unknown }).push === true }
  } catch { return OFF }
}

let cachedRaw: string | null = null
let cached: PromotionAlert = OFF
function snapshot() {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { /* stockage indisponible : pas d'inscription */ }
  if (raw !== cachedRaw) { cachedRaw = raw; cached = parseAlert(raw) }
  return cached
}
function listen(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener('storage', onChange) }
}

/** Enregistre l'inscription ; renvoie false si l'appareil refuse le stockage, pour ne jamais annoncer une fausse inscription. */
export function saveAlert(alert: PromotionAlert | null) {
  try {
    if (alert?.subscribed) localStorage.setItem(KEY, JSON.stringify(alert))
    else localStorage.removeItem(KEY)
  } catch { return false }
  window.dispatchEvent(new Event(EVENT))
  return true
}

export const usePromotionAlert = () => useSyncExternalStore(listen, snapshot, () => OFF)
