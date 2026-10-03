/**
 * User Profile Validation Schemas
 *
 * Yup schemas for all user-profile form inputs and server action payloads.
 * Types are automatically inferred from schemas via yup.InferType.
 */

import * as yup from 'yup';

import { USER_PROFILE_VALIDATION_MESSAGES as V } from '@/features/user-profile/constants/messages';
import { RESERVED_USERNAMES } from '@/features/user-profile/constants/reserved-usernames';

// ---------------------------------------------------------------------------
// Reusable field validators
// ---------------------------------------------------------------------------

const displayNameField = yup.string().max(100, V.DISPLAY_NAME_MAX).optional();

const profileBioField = yup.string().max(500, V.BIO_MAX).optional();

const locationField = yup.string().max(100, V.LOCATION_MAX).optional();

// ---------------------------------------------------------------------------
// Edit profile schema
// Used by updatePublicProfileAction and EditProfileDialog / PublicProfileSettingsSection
// ---------------------------------------------------------------------------

/**
 * Schema for editing public profile fields.
 * All fields are optional — partial updates are allowed.
 */
export const editProfileSchema = yup.object({
  displayName: displayNameField,
  profileBio: profileBioField,
  location: locationField,
  profileIsPublic: yup.boolean().optional(),
  showActivity: yup.boolean().optional(),
  showLocation: yup.boolean().optional(),
  showLikedProducts: yup.boolean().optional(),
  showComments: yup.boolean().optional(),
});

export type EditProfileSchemaInput = yup.InferType<typeof editProfileSchema>;

// ---------------------------------------------------------------------------
// Follow user schema
// Used by followUserAction
// ---------------------------------------------------------------------------

/**
 * Schema for the follow-user action.
 * Validates that a target user ID is provided.
 */
export const followUserSchema = yup.object({
  followingId: yup.string().required(V.FOLLOWING_ID_REQUIRED),
});

export type FollowUserSchemaInput = yup.InferType<typeof followUserSchema>;

// ---------------------------------------------------------------------------
// Username schema
// Used by checkUsernameAvailabilityAction and updateUsernameAction
// ---------------------------------------------------------------------------

/**
 * Schema for validating a username.
 *
 * Rules:
 * - Alphanumeric characters and underscores only (a-z, A-Z, 0-9, _)
 * - Between 3 and 30 characters
 */
export const usernameSchema = yup.object({
  username: yup
    .string()
    .required(V.USERNAME_REQUIRED)
    .min(3, V.USERNAME_MIN)
    .max(30, V.USERNAME_MAX)
    .matches(/^[a-zA-Z0-9_]+$/, V.USERNAME_FORMAT)
    .test(
      'not-reserved',
      V.USERNAME_RESERVED,
      (value) => !value || !RESERVED_USERNAMES.includes(value.toLowerCase()),
    ),
});

export type UsernameSchemaInput = yup.InferType<typeof usernameSchema>;
