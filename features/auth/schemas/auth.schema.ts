/**
 * Authentication Validation Schemas
 *
 * This file composes complete validation schemas for all authentication
 * use cases by combining the reusable field validators from authFields.ts.
 *
 * Important: validation messages are next-intl keys (not hardcoded strings),
 * so the UI can translate them via `t(error.message)`.
 */

import * as yup from 'yup';

import { AUTH_VALIDATION_MESSAGES } from '@/features/auth/constants/messages';
import { emailField, passwordField } from '@/features/auth/schemas/authFields';

/**
 * Signup Schema
 */
export const signupSchema = yup.object({
  email: emailField.required(AUTH_VALIDATION_MESSAGES.EMAIL_REQUIRED),
  password: passwordField.required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
    .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
});

/**
 * Login Schema
 *
 * Minimal requirements:
 * - Valid email format
 * - Password presence (no strength validation)
 */
export const loginSchema = yup.object({
  email: emailField.required(AUTH_VALIDATION_MESSAGES.EMAIL_REQUIRED),
  password: yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
});

/**
 * Password Reset Request Schema
 */
export const resetPasswordRequestSchema = yup.object({
  email: emailField.required(AUTH_VALIDATION_MESSAGES.EMAIL_REQUIRED),
});

/**
 * Password Reset Schema
 */
export const resetPasswordSchema = yup.object({
  password: passwordField.required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
    .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
});

/**
 * Change Password Schema
 *
 * Used by authenticated email/password users to change their current password.
 * - currentPassword: plain string required — no strength rules, just presence check
 * - password: full strength validation via passwordField, and must differ from
 *   currentPassword (compares the two typed strings only; no server data)
 * - confirmPassword: must match password
 */
export const changePasswordSchema = yup.object({
  currentPassword: yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
  password: passwordField
    .required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED)
    // Last in the chain so `required` and the strength rules report first.
    // Strict equality, like Supabase; no trim or normalization.
    .test('differs', AUTH_VALIDATION_MESSAGES.PASSWORD_MUST_DIFFER, function (value) {
      const current = this.parent.currentPassword;
      return !value || !current || value !== current;
    }),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
    .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
});

/**
 * Update Profile Schema
 */
export const updateProfileSchema = yup
  .object({
    email: emailField.optional(),
    password: passwordField.optional(),
    confirmPassword: yup.string().when('password', {
      is: (password: string | undefined) => password && password.length > 0,
      then: (schema) =>
        schema
          .oneOf([yup.ref('password')], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
          .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
      otherwise: (schema) => schema.optional(),
    }),
  })
  .test(
    'at-least-one-field',
    AUTH_VALIDATION_MESSAGES.PROFILE_AT_LEAST_ONE_FIELD,
    (value) => !!(value?.email || value?.password)
  );

/**
 * Email Change Schema
 *
 * Used by authenticated users to request an email address change.
 * - newEmail: valid email format, required
 * - currentPassword: plain string required — reauthentication before email update
 */
export const emailChangeSchema = yup.object({
  newEmail: emailField.required(AUTH_VALIDATION_MESSAGES.NEW_EMAIL_REQUIRED),
  currentPassword: yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
});

/**
 * Resend Signup Confirmation Schema
 */
export const resendSignupConfirmationSchema = yup.object({
  email: emailField.required(AUTH_VALIDATION_MESSAGES.EMAIL_REQUIRED),
});

/**
 * Inferred TypeScript types from schemas
 */
export type SignupInput = yup.InferType<typeof signupSchema>;
export type LoginInput = yup.InferType<typeof loginSchema>;
export type ResetPasswordRequestInput = yup.InferType<typeof resetPasswordRequestSchema>;
export type ResetPasswordInput = yup.InferType<typeof resetPasswordSchema>;
export type ChangePasswordInput = yup.InferType<typeof changePasswordSchema>;
export type SetupPasswordInput = ResetPasswordInput;
export type UpdateProfileInput = yup.InferType<typeof updateProfileSchema>;
export type EmailChangeInput = yup.InferType<typeof emailChangeSchema>;
export type ResendSignupConfirmationInput = yup.InferType<typeof resendSignupConfirmationSchema>;
