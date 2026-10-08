/**
 * Reusable Authentication Field Validators
 *
 * This file contains base validation rules for individual fields
 * used across multiple authentication schemas. By extracting these
 * as reusable validators, we follow DRY principles and ensure
 * consistent validation rules across all auth flows.
 *
 * These fields are composed into complete schemas in auth.schema.ts
 */

import * as yup from 'yup';

import { AUTH_VALIDATION_MESSAGES } from '@/features/auth/constants/messages';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_NUMBER_REGEX,
  PASSWORD_UPPERCASE_REGEX,
} from '@/features/auth/constants/validation.constants';

/**
 * Email field validator
 *
 * Validates email format and normalizes the value by:
 * - Converting to lowercase
 * - Trimming whitespace
 *
 * This ensures consistent email storage and comparison
 */
export const emailField = yup
  .string()
  .email(AUTH_VALIDATION_MESSAGES.EMAIL_INVALID)
  .lowercase()
  .trim();

/**
 * Password field validator for signup and password reset
 *
 * Enforces password strength requirements:
 * - Minimum 8 characters
 * - At least one uppercase letter
 * - At least one number
 *
 * Note: Login schema does NOT use this validator to avoid
 * rejecting existing users with weaker passwords
 */
export const passwordField = yup
  .string()
  .min(PASSWORD_MIN_LENGTH, AUTH_VALIDATION_MESSAGES.PASSWORD_MIN_LENGTH)
  .matches(PASSWORD_UPPERCASE_REGEX, AUTH_VALIDATION_MESSAGES.PASSWORD_UPPERCASE)
  .matches(PASSWORD_NUMBER_REGEX, AUTH_VALIDATION_MESSAGES.PASSWORD_NUMBER);
