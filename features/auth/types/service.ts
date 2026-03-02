/**
 * Auth Service Layer Types
 *
 * Type definitions for auth service layer functions.
 */

import type { UpdateProfileInput } from '@/features/auth/schemas/auth.schema';

import type { User } from '@prisma/client';

/**
 * Derived from Prisma User — email + supabaseId are the inputs provided
 * by Supabase Auth at registration time.
 */
export type CreateUserServiceParams = Pick<User, 'email' | 'supabaseId'>;

/**
 * Derived from Yup UpdateProfileInput — excludes confirmPassword
 * which is front-end only validation.
 */
export type UpdateUserProfileParams = Omit<UpdateProfileInput, 'confirmPassword'>;
