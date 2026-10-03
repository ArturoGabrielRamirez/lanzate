/**
 * Auth Schema Factory
 *
 * Thin `create*Schema()` wrappers around the canonical schemas defined in
 * auth.schema.ts. Client form components call these (instead of importing
 * the schemas directly) so a future per-field customization (e.g. a form
 * that needs a stricter password rule) has a single place to branch from
 * without touching auth.schema.ts.
 *
 * This file used to redefine every schema's rules from scratch with its
 * own yup.object({...}) calls — a second, hand-maintained copy of the same
 * validation rules as auth.schema.ts that could silently drift (e.g. a
 * password rule changed in one file and not the other) since nothing
 * enforced they stayed identical (docs/account-store-branch-lifecycle.md
 * §7, hallazgo 11). Each wrapper below now just returns the shared
 * singleton instance — auth.schema.ts is the only place the actual rules
 * live.
 */
import { emailField, passwordField } from "@/features/auth/schemas/authFields";
import {
  changePasswordSchema,
  emailChangeSchema,
  loginSchema,
  resendSignupConfirmationSchema,
  resetPasswordRequestSchema,
  resetPasswordSchema,
  signupSchema,
  updateProfileSchema,
} from "@/features/auth/schemas/auth.schema";

export const createEmailField = () => emailField.clone();

export const createPasswordField = () => passwordField.clone();

export const createSignupSchema = () => signupSchema;

export const createLoginSchema = () => loginSchema;

export const createResetPasswordRequestSchema = () => resetPasswordRequestSchema;

export const createResetPasswordSchema = () => resetPasswordSchema;

export const createChangePasswordSchema = () => changePasswordSchema;

export const createUpdateProfileSchema = () => updateProfileSchema;

export const createEmailChangeSchema = () => emailChangeSchema;

export const createResendSignupConfirmationSchema = () => resendSignupConfirmationSchema;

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
