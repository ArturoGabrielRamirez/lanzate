/**
 * Auth Data Layer
 *
 * Exports all pure database operations for authentication.
 */
export { createUserData } from '@/features/auth/data/createUser.data';
export { findUserByEmailData } from '@/features/auth/data/findUserByEmail.data';
export { findUserByIdData } from '@/features/auth/data/findUserById.data';
export { updateUserData } from '@/features/auth/data/updateUser.data';
export { getUserBySupabaseId } from '@/features/auth/data/getUserBySupabaseId.data';
export { createEmailChangeRequestData } from '@/features/auth/data/createEmailChangeRequest.data';
export { findPendingEmailChangeRequestData } from '@/features/auth/data/find-pending-email-change-request.data';
export {
  findAwaitingOldEmailConfirmData,
  markOldEmailConfirmedByRequestIdData,
} from '@/features/auth/data/confirm-old-email-change.data';
export { findActiveEmailChangeRequestData } from '@/features/auth/data/findActiveEmailChangeRequest.data';
export { updateEmailChangeRequestData } from '@/features/auth/data/updateEmailChangeRequest.data';
export {
  markOldEmailConfirmed,
  markNewEmailConfirmed,
} from '@/features/auth/data/updateEmailChangeRequestConfirmation.data';
export { getDbUserByFacebookIdData } from '@/features/auth/data/get-db-user-by-facebook-id.data';
export { insertOtpCodeData } from '@/features/auth/data/insert-otp-code.data';
export { consumeOtpCodeData } from '@/features/auth/data/consume-otp-code.data';
export { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
