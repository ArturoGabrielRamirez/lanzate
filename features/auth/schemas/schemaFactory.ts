import * as yup from "yup";

import { AUTH_VALIDATION_MESSAGES } from "@/features/auth/constants/messages";
import { emailField, passwordField } from "@/features/auth/schemas/authFields";

export const createEmailField = () => emailField.clone();

export const createPasswordField = () => passwordField.clone();

export const createSignupSchema = () =>
  yup.object({
    email: createEmailField().required(AUTH_VALIDATION_MESSAGES.EMAIL_REQUIRED),
    password: createPasswordField().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
    confirmPassword: yup
      .string()
      .oneOf([yup.ref("password")], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
      .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
  });

export const createLoginSchema = () =>
  yup.object({
    email: createEmailField().required(AUTH_VALIDATION_MESSAGES.EMAIL_REQUIRED),
    password: yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
  });

export const createResetPasswordRequestSchema = () =>
  yup.object({
    email: createEmailField().required(AUTH_VALIDATION_MESSAGES.EMAIL_REQUIRED),
  });

export const createResetPasswordSchema = () =>
  yup.object({
    password: createPasswordField().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
    confirmPassword: yup
      .string()
      .oneOf([yup.ref("password")], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
      .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
  });

/**
 * Change Password Schema Factory
 *
 * Used by authenticated email/password users to change their current password.
 * - currentPassword: plain string required — no strength rules, just presence check
 * - password: full strength validation via passwordField
 * - confirmPassword: must match password
 */
export const createChangePasswordSchema = () =>
  yup.object({
    currentPassword: yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
    password: createPasswordField().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
    confirmPassword: yup
      .string()
      .oneOf([yup.ref("password")], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
      .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
  });

export const createUpdateProfileSchema = () =>
  yup
    .object({
      email: createEmailField().optional(),
      password: createPasswordField().optional(),
      confirmPassword: yup.string().when("password", {
        is: (password: string | undefined) => password && password.length > 0,
        then: (schema) =>
          schema
            .oneOf([yup.ref("password")], AUTH_VALIDATION_MESSAGES.PASSWORDS_MUST_MATCH)
            .required(AUTH_VALIDATION_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
        otherwise: (schema) => schema.optional(),
      }),
    })
    .test(
      "at-least-one-field",
      AUTH_VALIDATION_MESSAGES.PROFILE_AT_LEAST_ONE_FIELD,
      (value) => !!(value.email || value.password)
    );

/**
 * Email Change Schema Factory
 *
 * Used by authenticated users to request an email address change.
 * - newEmail: valid email format, required
 * - currentPassword: plain string required — reauthentication before email update
 */
export const createEmailChangeSchema = () =>
  yup.object({
    newEmail: createEmailField().required(AUTH_VALIDATION_MESSAGES.NEW_EMAIL_REQUIRED),
    currentPassword: yup.string().required(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED),
  });

export type {
  SignupInput,
  LoginInput,
  ResetPasswordRequestInput,
  ResetPasswordInput,
  ChangePasswordInput,
  SetupPasswordInput,
  UpdateProfileInput,
  EmailChangeInput,
} from "@/features/auth/schemas/auth.schema";
