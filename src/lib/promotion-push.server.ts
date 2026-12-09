import { ONESIGNAL_APP_ID, PROMO_ALERT_TAG, PROMOTIONS_URL } from './onesignal-config'

const RESEND_AFTER_MS = 7 * 24 * 60 * 60 * 1000

export type PromotionPush = { id: string; name: string; price: number; old_price?: number | null | undefined }

/** Texte de la notification : uniquement le nom, le prix et la remise réellement enregistrés par la boutique. */
export function promotionPushMessage(product: PromotionPush) {
  const money = (value: number) => `${new Intl.NumberFormat('fr-FR').format(value)} FCFA`
  const discount = Math.round((1 - product.price / (product.old_price ?? product.price)) * 100)
  return { heading: `Nouvelle promotion : −${discount} %`, content: `${product.name} à ${money(product.price)} au lieu de ${money(product.old_price ?? product.price)}.` }
}

/** Envoie une notification aux appareils inscrits, au plus une fois par produit et par semaine. */
export async function notifyNewPromotion(product: PromotionPush): Promise<'sent' | 'skipped' | 'not_configured'> {
  const key = process.env['ONESIGNAL_REST_API_KEY']
  if (!key || !ONESIGNAL_APP_ID) return 'not_configured'
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
  const { data: previous, error: readError } = await supabaseAdmin.from('promotion_alerts_sent').select('sent_at').eq('product_id', product.id).maybeSingle()
  if (readError) throw new Error(`Registre des alertes illisible : ${readError.message}`)
  if (previous && Date.now() - new Date(previous.sent_at).getTime() < RESEND_AFTER_MS) return 'skipped'
  // Le registre est écrit avant l'envoi : deux enregistrements rapprochés ne produisent pas deux notifications.
  const { error: writeError } = await supabaseAdmin.from('promotion_alerts_sent').upsert({ product_id: product.id, sent_at: new Date().toISOString() })
  if (writeError) throw new Error(`Registre des alertes non enregistré : ${writeError.message}`)
  const { heading, content } = promotionPushMessage(product)
  const response = await fetch('https://api.onesignal.com/notifications?c=push', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'content-type': 'application/json', authorization: `Key ${key}` },
    body: JSON.stringify({
      app_id: ONESIGNAL_APP_ID,
      target_channel: 'push',
      filters: [{ field: 'tag', key: PROMO_ALERT_TAG, relation: '=', value: '1' }],
      headings: { en: heading, fr: heading },
      contents: { en: content, fr: content },
      url: `${PROMOTIONS_URL}#offres`,
    }),
  })
  if (!response.ok) {
    // L'envoi a échoué : on libère le registre pour qu'un prochain enregistrement puisse réessayer.
    await supabaseAdmin.from('promotion_alerts_sent').delete().eq('product_id', product.id)
    throw new Error(`OneSignal a refusé l'envoi [${response.status}] : ${(await response.text()).slice(0, 300)}`)
  }
  return 'sent'
}
