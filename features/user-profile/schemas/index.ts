/**
 * User Profile Schemas Index
 *
 * Central barrel export for all user-profile validation schemas.
 */

export {
  editProfileSchema,
  followUserSchema,
  usernameSchema,
} from '@/features/user-profile/schemas/user-profile.schema';

export type {
  EditProfileSchemaInput,
  FollowUserSchemaInput,
  UsernameSchemaInput,
} from '@/features/user-profile/schemas/user-profile.schema';
