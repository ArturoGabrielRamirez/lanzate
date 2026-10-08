/**
 * Auth Utilities
 *
 * Exports all authentication utility functions.
 */
export { generateUsername } from '@/features/auth/utils/generateUsername';
export { getAuthUser } from '@/features/auth/utils/getAuthUser';
export { getAuthSession } from '@/features/auth/utils/getAuthSession';
export { validateAuthStatus } from '@/features/auth/utils/validate-auth-status';
export { requireAuth } from '@/features/auth/utils/require-auth';
export { isNewUser } from '@/features/auth/utils/is-new-user';
export {
  isProtectedRoute,
  isAuthRoute,
  isPublicRoute,
  getPathnameWithoutLocale,
} from '@/features/auth/utils/routeGuards';
export { isAllowedDuringPendingDeletion } from '@/features/auth/utils/deletionGate';
export {
  createProxySupabaseClient,
  hasValidSession,
} from '@/features/auth/utils/supabaseProxy';
export { verifyAndDecodeSignedRequest } from '@/features/auth/utils/verify-facebook-signed-request';
export { generateOtpCode } from '@/features/auth/utils/generate-otp-code';
export { normalizeEmail } from '@/features/auth/utils/normalizeEmail';
export {
  issueOtpVerificationToken,
  verifyOtpVerificationToken,
} from '@/features/auth/utils/otp-verification-token';
