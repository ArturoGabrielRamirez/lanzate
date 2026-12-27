/**
 * Auth Service Layer
 *
 * Exports all business logic functions for authentication.
 */
export { createUserService } from '@/features/auth/services/create-user.service';
export { ensureDbUserService } from '@/features/auth/services/ensure-db-user.service';
export { validateCredentialsService } from '@/features/auth/services/validate-credentials.service';
export { closeOtherSessionsService } from '@/features/auth/services/close-other-sessions.service';
export { checkEmailChangeStatusService } from '@/features/auth/services/check-email-change-status.service';
export { requestEmailChangeService } from '@/features/auth/services/request-email-change.service';