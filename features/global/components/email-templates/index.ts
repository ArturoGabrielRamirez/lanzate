/**
 * Email Templates Index
 *
 * Exports all branded email templates and the shared design constants.
 *
 * Template locations (for voseo audit and future i18n reference):
 *   - Core transactional templates (audited for voseo in pre-launch polish sprint):
 *     - WelcomeEmail.tsx       — signup/welcome confirmation
 *     - PasswordResetEmail.tsx — password recovery
 *     - OrdersClaimedEmail.tsx — order/purchase confirmation (anonymous order linking)
 *   - Additional templates (voseo audit deferred post-launch):
 *     - OtpEmail.tsx, StoreCreatedEmail.tsx, FirstProductEmail.tsx,
 *       ContactNotificationEmail.tsx, ReplyEmail.tsx,
 *       StoreInvitationEmail.tsx, StoreInvitationAcceptedEmail.tsx,
 *       DeletionRequestedEmail.tsx, DeletionCancelledEmail.tsx, DeletionExecutedEmail.tsx
 */

export { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
export { WelcomeEmail } from '@/features/global/components/email-templates/WelcomeEmail';
export { PasswordResetEmail } from '@/features/global/components/email-templates/PasswordResetEmail';
export { StoreCreatedEmail } from '@/features/global/components/email-templates/StoreCreatedEmail';
export { StoreClosedEmail } from '@/features/global/components/email-templates/StoreClosedEmail';
export { BranchCreatedEmail } from '@/features/global/components/email-templates/BranchCreatedEmail';
export { BranchDeletedEmail } from '@/features/global/components/email-templates/BranchDeletedEmail';
export { FirstProductEmail } from '@/features/global/components/email-templates/FirstProductEmail';
export { ContactNotificationEmail } from '@/features/global/components/email-templates/ContactNotificationEmail';
export { ReplyEmail } from '@/features/global/components/email-templates/ReplyEmail';
export { OtpEmail } from '@/features/global/components/email-templates/OtpEmail';
export { OrdersClaimedEmail } from '@/features/global/components/email-templates/OrdersClaimedEmail';
export { DigitalDownloadEmail } from '@/features/global/components/email-templates/DigitalDownloadEmail';
export { OrderConfirmationEmail } from '@/features/global/components/email-templates/OrderConfirmationEmail';
export { WithdrawalRequestReceivedEmail } from '@/features/global/components/email-templates/WithdrawalRequestReceivedEmail';
export { WithdrawalRequestStoreEmail } from '@/features/global/components/email-templates/WithdrawalRequestStoreEmail';
export { OrderExpiredEmail } from '@/features/global/components/email-templates/OrderExpiredEmail';
export { StoreInvitationEmail } from '@/features/global/components/email-templates/StoreInvitationEmail';
export { StoreInvitationAcceptedEmail } from '@/features/global/components/email-templates/StoreInvitationAcceptedEmail';

export * from '@/features/global/components/email-templates/constants';
