/** Identifiant public de l'application OneSignal fourni par le propriétaire ; s'il est vide, aucune notification du navigateur n'est proposée. */
export const ONESIGNAL_APP_ID: string = (import.meta.env['VITE_ONESIGNAL_APP_ID'] as string | undefined) ?? '9b4625f8-9abf-48c2-91dd-13d3505c195c'
/** Étiquette OneSignal des appareils inscrits à l'alerte promotions. */
export const PROMO_ALERT_TAG = 'promo_alert'
/** Les notifications du navigateur sont liées à l'adresse officielle du site. */
export const PROMOTIONS_URL = 'https://toutsuiteannonces.com/promotions'
