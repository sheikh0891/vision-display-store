import { ONESIGNAL_APP_ID, PROMO_ALERT_TAG, PROMOTIONS_URL } from './onesignal-config'

const PUSH_HOSTNAME = new URL(PROMOTIONS_URL).hostname

declare global {
  interface Window {
    OneSignalDeferred?: Array<(OneSignal: any) => void>
  }
}

let initialized = false
let initializationPromise: Promise<void> | null = null

export function initOneSignal() {
  if (typeof window === 'undefined') return Promise.resolve()
  if (initialized) return Promise.resolve()
  if (initializationPromise) return initializationPromise

  const appId = ONESIGNAL_APP_ID

  if (!appId || window.location.hostname !== PUSH_HOSTNAME) return Promise.resolve()

  initializationPromise = new Promise<void>((resolve, reject) => {
    window.OneSignalDeferred = window.OneSignalDeferred || []

    window.OneSignalDeferred.push(async (OneSignal) => {
      try {
        if (initialized) {
          resolve()
          return
        }

        await OneSignal.init({
          appId,
        })

        initialized = true
        resolve()
      } catch (error) {
        console.error('Erreur initialisation OneSignal:', error)
        reject(error)
      }
    })

    if (!document.getElementById('onesignal-sdk-script')) {
      const script = document.createElement('script')
      script.id = 'onesignal-sdk-script'
      script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'
      script.async = true
      document.head.appendChild(script)
    }
  })

  return initializationPromise
}

export async function subscribeToNotifications() {
  try {
    await initOneSignal()

    if (!window.OneSignalDeferred) return

    window.OneSignalDeferred.push(async (OneSignal) => {
      await OneSignal.Notifications.requestPermission()
    })
  } catch (error) {
    console.error('Erreur abonnement notifications:', error)
  }
}

/** OneSignal n'accepte que l'adresse officielle du site : ailleurs (aperçu), seule l'alerte sur le site est proposée. */
export const pushConfigured = () => Boolean(ONESIGNAL_APP_ID) && typeof window !== 'undefined' && window.location.hostname === PUSH_HOSTNAME

/** Exécute une action OneSignal une fois le service prêt ; null si le service est absent, bloqué ou trop lent. */
async function withOneSignal<T>(action: (OneSignal: any) => Promise<T>): Promise<T | null> {
  if (typeof window === 'undefined' || !pushConfigured()) return null
  try {
    await Promise.race([initOneSignal(), new Promise((_, reject) => setTimeout(() => reject(new Error('OneSignal timeout')), 10000))])
    return await new Promise<T | null>(resolve => {
      const timer = setTimeout(() => resolve(null), 10000)
      window.OneSignalDeferred!.push(async OneSignal => {
        try { resolve(await action(OneSignal)) } catch (error) { console.error('OneSignal:', error); resolve(null) } finally { clearTimeout(timer) }
      })
    })
  } catch { return null }
}

export type PushResult = 'enabled' | 'denied' | 'unavailable'

/** Inscrit cet appareil à l'alerte promotions ; « enabled » seulement si le navigateur a réellement accepté. */
export async function enablePromotionPush(): Promise<PushResult> {
  const result = await withOneSignal<PushResult>(async OneSignal => {
    if (!OneSignal.Notifications.isPushSupported()) return 'unavailable'
    if (!OneSignal.Notifications.permission) await OneSignal.Notifications.requestPermission()
    if (!OneSignal.Notifications.permission) return 'denied'
    await OneSignal.User.PushSubscription.optIn()
    OneSignal.User.addTag(PROMO_ALERT_TAG, '1')
    return 'enabled'
  })
  return result ?? 'unavailable'
}

/** Retire cet appareil de l'alerte promotions. */
export async function disablePromotionPush() {
  await withOneSignal(async OneSignal => { OneSignal.User.removeTag(PROMO_ALERT_TAG) })
}
