/**
 * Store Session Query Schemas
 *
 * Query of the three handoff steps. Messages are never shown: an invalid
 * query always ends in a redirect, never in a 400.
 */
import * as yup from 'yup';

import {
  STORE_HOST_MAX_LENGTH,
  STORE_SESSION_CODE_MAX_LENGTH,
  STORE_SESSION_NEXT_MAX_LENGTH,
  STORE_SESSION_NOTICES,
  STORE_SESSION_STATE_HASH_PATTERN,
} from '@/features/auth/constants/store-session.constants';
import { routing } from '@/i18n/routing';

const localeField = yup.string().oneOf([...routing.locales]).default(routing.defaultLocale);
const pageField = yup.string().oneOf(['login', 'signup']).default('login');

export const startStoreSessionQuerySchema = yup.object({
  next: yup.string().max(STORE_SESSION_NEXT_MAX_LENGTH).required(),
  locale: localeField,
  page: pageField,
});

export const issueStoreSessionQuerySchema = yup.object({
  host: yup.string().max(STORE_HOST_MAX_LENGTH).required(),
  sh: yup.string().matches(STORE_SESSION_STATE_HASH_PATTERN).required(),
  next: yup.string().max(STORE_SESSION_NEXT_MAX_LENGTH).required(),
  locale: localeField,
  page: pageField,
  claimed: yup.number().integer().min(1).max(1000).optional(),
  /** Only `start` writes it: the person signed out on purpose, so ask which account to use */
  choose: yup.string().oneOf(['1']).optional(),
});

export const completeStoreSessionQuerySchema = yup
  .object({
    code: yup.string().max(STORE_SESSION_CODE_MAX_LENGTH).optional(),
    error: yup.string().oneOf([...STORE_SESSION_NOTICES]).optional(),
  })
  .test('code-or-error', 'exactly one of code or error is required', (value) => Boolean(value?.code) !== Boolean(value?.error));

export type StartStoreSessionQuery = yup.InferType<typeof startStoreSessionQuerySchema>;
export type IssueStoreSessionQuery = yup.InferType<typeof issueStoreSessionQuerySchema>;
export type CompleteStoreSessionQuery = yup.InferType<typeof completeStoreSessionQuerySchema>;
