/**
 * Auth Service Layer Types
 *
 * Type definitions for auth service layer functions.
 */

import type { UpdateProfileInput } from '@/features/auth/schemas/auth.schema';

import type { User } from '@prisma/client';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';


/**
 * Derived from Prisma User — email + supabaseId are the inputs provided
 * by Supabase Auth at registration time.
 */
export type CreateUserServiceParams = Pick<User, 'email' | 'supabaseId'> & {
  displayName?: string | null;
  signupIpAddress?: string | null;
  signupUserAgent?: string | null;
};

/**
 * Derived from Yup UpdateProfileInput — excludes confirmPassword
 * which is front-end only validation.
 */
export type UpdateUserProfileParams = Omit<UpdateProfileInput, 'confirmPassword'>;

/** Discriminated union returned by checkEmailChangeStatusService. */
export type EmailChangeStatusResult =
  | { status: 'completed'; newEmail: string }
  | { status: 'expired' }
  | { status: 'not_found' }
  | { status: 'pending' };

/** Params for requestEmailChangeService. */
export interface RequestEmailChangeParams {
  authUser: SupabaseUser;
  dbUser: { id: string };
  newEmail: string;
  currentPassword: string;
  /** Base URL without requestId — the service appends ?requestId after creating the record. */
  emailRedirectToBase: string;
  supabase: SupabaseClient;
}
