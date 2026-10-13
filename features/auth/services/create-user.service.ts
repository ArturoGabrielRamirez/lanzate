/**
 * Create User Service
 *
 * Business logic for creating a new user in the database.
 * - Auto-generates username from email
 * - Validates email uniqueness
 * - Creates user record, auto-disambiguating the username on collision
 *
 * @param params - User creation parameters
 * @returns The created user record
 * @throws Error if email already exists, or if username collisions exceed
 *         MAX_USERNAME_ATTEMPTS (practically never — see generateUsername)
 *
 * @example
 * const user = await createUserService({
 *   email: 'john@example.com',
 *   supabaseId: 'uuid-123'
 * });
 * // user.username will be 'john' (auto-generated), or 'john7k2p' if 'john'
 * // was already taken by a different email's local part.
 */
import { Prisma } from '@prisma/client';
import { customAlphabet } from 'nanoid';

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { createUserData, findUserByEmailData } from '@/features/auth/data';
import type { CreateUserServiceParams } from '@/features/auth/types';
import { generateUsername } from '@/features/auth/utils';
import { RESERVED_USERNAMES } from '@/features/user-profile/constants/reserved-usernames';

// Lowercase alphanumeric only — matches usernameSchema's [a-zA-Z0-9_] rule
// (nanoid's default alphabet includes '-', which that schema rejects).
const generateUsernameSuffix = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 4);

const MAX_USERNAME_ATTEMPTS = 5;

function isUsernameUniqueConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002' &&
    ((error.meta?.target as string[] | undefined)?.includes('username') ?? false)
  );
}

export async function createUserService(params: CreateUserServiceParams) {
  const { email, supabaseId, displayName, signupIpAddress, signupUserAgent } = params;

  // Check if user already exists
  const existingUser = await findUserByEmailData(email);

  if (existingUser) {
    throw new Error(AUTH_ERROR_MESSAGES.USER_ALREADY_EXISTS);
  }

  const baseUsername = generateUsername(email);
  // Reserved words (admin, soporte, lanzate, ...) are never actually taken
  // in the DB, so the unique-constraint retry below would never catch
  // them — skip straight to a suffixed variant, same end result as a real
  // collision (see RESERVED_USERNAMES for why this matters: every profile
  // defaults to public at /u/<username>).
  let username = RESERVED_USERNAMES.includes(baseUsername)
    ? `${baseUsername}${generateUsernameSuffix()}`
    : baseUsername;

  for (let attempt = 0; attempt < MAX_USERNAME_ATTEMPTS; attempt++) {
    try {
      return await createUserData({ email, username, supabaseId, displayName, signupIpAddress, signupUserAgent });
    } catch (error) {
      if (!isUsernameUniqueConflict(error) || attempt === MAX_USERNAME_ATTEMPTS - 1) {
        throw error;
      }
      // Different email, same local part (e.g. juan@gmail.com / juan@hotmail.com)
      // — retry with a disambiguating suffix instead of failing the signup.
      username = `${baseUsername}${generateUsernameSuffix()}`;
    }
  }

  // Unreachable — the loop always returns or throws — but keeps TS happy.
  throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
}
