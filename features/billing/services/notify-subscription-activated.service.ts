import { findUserByIdData } from '@/features/auth/data/findUserById.data'
import type { SubscriptionActivatedDetails } from '@/features/billing/types/billing'
import { NewSubscriptionAlertEmail } from '@/features/global/components/email-templates/NewSubscriptionAlertEmail'
import { SubscriptionActivatedEmail } from '@/features/global/components/email-templates/SubscriptionActivatedEmail'
import { sendEmail } from '@/features/global/services/email.service'
import { createAccountNotificationData } from '@/features/notifications/data/create-account-notification.data'

export async function notifySubscriptionActivatedService({
  userId,
  planName,
  nextBillingDate,
}: SubscriptionActivatedDetails): Promise<void> {
  const user = await findUserByIdData(userId)
  if (!user) {
    console.error(`[notifySubscriptionActivatedService] User not found for userId=${userId}`)
    return
  }

  sendEmail({
    to: user.email,
    subject: `¡Tu plan Lanzate ${planName} está activo!`,
    react: SubscriptionActivatedEmail({
      email: user.email,
      planName,
      nextBillingDate,
    }),
  }).catch((e) => console.error('[notifySubscriptionActivatedService] User email error:', e))

  const alertEmail = process.env.LANZATE_ALERT_EMAIL
  if (alertEmail) {
    sendEmail({
      to: alertEmail,
      subject: `Nueva suscripción: ${user.email} activó Lanzate ${planName}`,
      react: NewSubscriptionAlertEmail({
        userEmail: user.email,
        planName,
        nextBillingDate,
      }),
    }).catch((e) => console.error('[notifySubscriptionActivatedService] Alert email error:', e))
  }

  createAccountNotificationData(userId, 'PLAN_ACTIVATED', { planName })
    .catch((e) => console.error('[notifySubscriptionActivatedService] Account notification error:', e))
}
