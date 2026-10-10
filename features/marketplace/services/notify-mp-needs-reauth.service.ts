import { MpNeedsReauthEmail } from '@/features/global/components/email-templates/MpNeedsReauthEmail'
import { APP_URL } from '@/features/global/components/email-templates/constants'
import { sendEmail } from '@/features/global/services/email.service'
import type { MpNeedsReauthDetails } from '@/features/marketplace/types/marketplace.types'

export async function notifyMpNeedsReauthService({
  storeName,
  storeSubdomain,
  ownerEmail,
}: MpNeedsReauthDetails): Promise<void> {
  const settingsUrl = `${APP_URL}/stores/${storeSubdomain}/settings/payments`

  await sendEmail({
    to: ownerEmail,
    subject: `Tu conexión con MercadoPago expiró — ${storeName}`,
    react: MpNeedsReauthEmail({ email: ownerEmail, storeName, settingsUrl }),
  })
}
