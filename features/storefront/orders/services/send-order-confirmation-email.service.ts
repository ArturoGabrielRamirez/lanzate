import { OrderConfirmationEmail } from '@/features/global/components/email-templates/OrderConfirmationEmail'
import { sendEmail } from '@/features/global/services/email.service'
import { STOREFRONT_WITHDRAWAL_ROUTE } from '@/features/storefront/constants'
import { getOrderConfirmationRecipientData } from '@/features/storefront/orders/data/get-order-confirmation-recipient.data'
import { getStorefrontOrderTrackingData } from '@/features/storefront/orders/data/get-storefront-order-tracking.data'
import { buildOrderConfirmationEmailProps } from '@/features/storefront/orders/utils/build-order-confirmation-email-props'
import { withEmailLocale } from '@/features/storefront/orders/utils/with-email-locale'
import { buildStorefrontOrderUrl } from '@/features/storefront/utils/storefront-order-url'
import { buildStorefrontUrl } from '@/features/withdrawal-requests/utils/build-storefront-url'

/**
 * Emails the buyer the confirmation of an online order, once, when it is
 * created. It is the only way a guest can find their order again.
 *
 * Reuses the order's tracking data (the same the buyer's page shows), so the
 * mail and the page never disagree. No email on the order: nothing is sent.
 * Never throws: the order already exists, so a mail problem only gets logged.
 * Awaited by the actions, since on Vercel work left after the response may never run.
 */
export async function sendOrderConfirmationEmailService(orderId: string): Promise<boolean> {
  try {
    const recipient = await getOrderConfirmationRecipientData(orderId)
    if (!recipient) return false

    const tracking = await getStorefrontOrderTrackingData(orderId, recipient.storeSubdomain)
    if (!tracking) return false

    const withdrawalUrl = new URL(`${buildStorefrontUrl(recipient.storeSubdomain)}${STOREFRONT_WITHDRAWAL_ROUTE}`)
    withdrawalUrl.searchParams.set('order', orderId)

    const props = buildOrderConfirmationEmailProps({
      tracking,
      customerName: recipient.customerName,
      storeName: recipient.storeName,
      orderUrl: withEmailLocale(buildStorefrontOrderUrl(recipient.storeSubdomain, orderId)),
      withdrawalUrl: withEmailLocale(withdrawalUrl.toString()),
    })

    await sendEmail({
      to: recipient.customerEmail,
      subject: `Recibimos tu pedido #${props.orderNumber} en ${recipient.storeName}`,
      react: OrderConfirmationEmail(props),
    })
    return true
  } catch (error) {
    console.error(`[sendOrderConfirmationEmailService] order ${orderId}:`, error instanceof Error ? error.message : error)
    return false
  }
}
