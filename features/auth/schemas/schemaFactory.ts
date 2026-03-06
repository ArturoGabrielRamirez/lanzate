import * as yup from "yup";

import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_NUMBER_REGEX,
  PASSWORD_UPPERCASE_REGEX,
} from "@/features/auth/constants/validation.constants";

const VALIDATION_KEYS = {
  EMAIL_INVALID: "auth.validation.email.invalid",
  EMAIL_REQUIRED: "auth.validation.email.required",
  PASSWORD_MIN_LENGTH: "auth.validation.password.minLength",
  PASSWORD_UPPERCASE: "auth.validation.password.uppercase",
  PASSWORD_NUMBER: "auth.validation.password.number",
  PASSWORD_REQUIRED: "auth.validation.password.required",
  PASSWORD_MUST_MATCH: "auth.validation.password.mustMatch",
  PASSWORD_CONFIRM_REQUIRED: "auth.validation.password.confirmRequired",
  PROFILE_AT_LEAST_ONE_FIELD: "auth.validation.profile.atLeastOneField",
} as const;

export const createEmailField = () =>
  yup.string().email(VALIDATION_KEYS.EMAIL_INVALID).lowercase().trim();

export const createPasswordField = () =>
  yup
    .string()
    .min(PASSWORD_MIN_LENGTH, VALIDATION_KEYS.PASSWORD_MIN_LENGTH)
    .matches(PASSWORD_UPPERCASE_REGEX, VALIDATION_KEYS.PASSWORD_UPPERCASE)
    .matches(PASSWORD_NUMBER_REGEX, VALIDATION_KEYS.PASSWORD_NUMBER);

export const createSignupSchema = () =>
  yup.object({
    email: createEmailField().required(VALIDATION_KEYS.EMAIL_REQUIRED),
    password: createPasswordField().required(VALIDATION_KEYS.PASSWORD_REQUIRED),
    confirmPassword: yup
      .string()
      .oneOf([yup.ref("password")], VALIDATION_KEYS.PASSWORD_MUST_MATCH)
      .required(VALIDATION_KEYS.PASSWORD_CONFIRM_REQUIRED),
  });

export const createLoginSchema = () =>
  yup.object({
    email: createEmailField().required(VALIDATION_KEYS.EMAIL_REQUIRED),
    password: yup.string().required(VALIDATION_KEYS.PASSWORD_REQUIRED),
  });

export const createResetPasswordRequestSchema = () =>
  yup.object({
    email: createEmailField().required(VALIDATION_KEYS.EMAIL_REQUIRED),
  });

export const createResetPasswordSchema = () =>
  yup.object({
    password: createPasswordField().required(VALIDATION_KEYS.PASSWORD_REQUIRED),
    confirmPassword: yup
      .string()
      .oneOf([yup.ref("password")], VALIDATION_KEYS.PASSWORD_MUST_MATCH)
      .required(VALIDATION_KEYS.PASSWORD_CONFIRM_REQUIRED),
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
            .oneOf([yup.ref("password")], VALIDATION_KEYS.PASSWORD_MUST_MATCH)
            .required(VALIDATION_KEYS.PASSWORD_CONFIRM_REQUIRED),
        otherwise: (schema) => schema.optional(),
      }),
    })
    .test(
      "at-least-one-field",
      VALIDATION_KEYS.PROFILE_AT_LEAST_ONE_FIELD,
      (value) => !!(value.email || value.password)
    );

export type {
  SignupInput,
  LoginInput,
  ResetPasswordRequestInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from "@/features/auth/schemas/auth.schema";

