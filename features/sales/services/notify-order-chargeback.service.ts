import { ChargebackNotificationEmail } from '@/features/global/components/email-templates/ChargebackNotificationEmail'
import { sendEmail } from '@/features/global/services/email.service'
import { findStoreOwnerEmailData } from '@/features/sales/data/find-store-owner-email.data'

interface OrderChargebackDetails {
  storeId: string
  orderId: string
  saleNumber: number
  amount: number
  currency: string
}

export async function notifyOrderChargebackService({
  storeId,
  orderId,
  saleNumber,
  amount,
  currency,
}: OrderChargebackDetails): Promise<void> {
  const ownerInfo = await findStoreOwnerEmailData(storeId)
  if (!ownerInfo) {
    console.error(`[notifyOrderChargebackService] Store owner not found for storeId=${storeId}`)
    return
  }

  const orderNumber = String(saleNumber).padStart(4, '0')

  await sendEmail({
    to: ownerInfo.ownerEmail,
    subject: `Contracargo recibido — Orden #${orderNumber} · ${ownerInfo.storeName}`,
    react: ChargebackNotificationEmail({
      email: ownerInfo.ownerEmail,
      storeName: ownerInfo.storeName,
      orderNumber,
      amount,
      currency,
      orderId,
    }),
  })
}
