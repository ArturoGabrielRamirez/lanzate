import { hasLocale } from 'next-intl';

import { DEFAULT_APP_URL } from '@/features/auth/constants/routes';
import {
  STORE_SESSION_CHOOSE_PARAM,
  STORE_SESSION_COMPLETE_ROUTE,
  STORE_SESSION_CONTINUE_ROUTE,
  STORE_SESSION_ISSUE_ROUTE,
  STORE_SESSION_NOTICE_PARAM,
} from '@/features/auth/constants/store-session.constants';
import type { StoreSessionNotice } from '@/features/auth/types/store-session.types';
import { routing } from '@/i18n/routing';

/** Origin of the root app (NEXT_PUBLIC_APP_URL), without a trailing slash */
export function getStoreSessionAppOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_APP_URL).origin;
  } catch {
    return new URL(DEFAULT_APP_URL).origin;
  }
}

/** The locale if it is a known one, the default otherwise */
export function toKnownLocale(raw: string | null | undefined): string {
  return raw && hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
}

/**
 * Address of `issue` on the root (what `start` sends to, and what login,
 * signup, terms and claim come back to). One builder for both sides so they
 * cannot diverge.
 */
export function buildStoreSessionIssueUrl(params: {
  host: string;
  sh: string;
  next: string;
  locale: string;
  page: string;
  claimed?: number;
  /** Adds `choose=1` (the person signed out on purpose); only when true */
  choose?: boolean;
}): string {
  const url = new URL(STORE_SESSION_ISSUE_ROUTE, getStoreSessionAppOrigin());
  url.searchParams.set('host', params.host);
  url.searchParams.set('sh', params.sh);
  url.searchParams.set('next', params.next);
  url.searchParams.set('locale', params.locale);
  url.searchParams.set('page', params.page);
  if (params.claimed !== undefined) url.searchParams.set('claimed', String(params.claimed));
  if (params.choose) url.searchParams.set(STORE_SESSION_CHOOSE_PARAM, '1');
  return url.toString();
}

/**
 * Address of the "Continue as..." screen on the root (`issue` sends there when the
 * person signed out on purpose). Never carries `choose`: continuing goes back to `issue`.
 */
export function buildStoreSessionContinueUrl(params: {
  host: string;
  sh: string;
  next: string;
  locale: string;
  page: string;
  claimed?: number;
}): string {
  const url = new URL(`/${params.locale}${STORE_SESSION_CONTINUE_ROUTE}`, getStoreSessionAppOrigin());
  url.searchParams.set('host', params.host);
  url.searchParams.set('sh', params.sh);
  url.searchParams.set('next', params.next);
  url.searchParams.set('page', params.page);
  if (params.claimed !== undefined) url.searchParams.set('claimed', String(params.claimed));
  return url.toString();
}

/**
 * A page of the root that comes back to `redirect` (login, signup, accept-terms).
 * `redirect` is the raw address; it is encoded here. One builder for `issue` and the
 * "Continue as..." screen so both login addresses always match.
 */
export function buildRootAuthPageUrl(params: { locale: string; page: string; redirect: string }): string {
  return `${getStoreSessionAppOrigin()}/${params.locale}/${params.page}?redirect=${encodeURIComponent(params.redirect)}`;
}

/** "Portada de la raíz": {app}/{locale}, no notice */
export function buildRootHomeUrl(locale: string): string {
  return `${getStoreSessionAppOrigin()}/${locale}`;
}

/** Home of a store, optionally with the notice the store shows once */
export function buildStoreHomeUrl(storeOrigin: string, locale: string, notice?: StoreSessionNotice): string {
  const base = `${storeOrigin}/${locale}`;
  return notice ? `${base}?${STORE_SESSION_NOTICE_PARAM}=${notice}` : base;
}

/** `complete?error=X` on the store (what `issue` sends when it cannot hand a code over) */
export function buildStoreCompleteErrorUrl(storeOrigin: string, notice: StoreSessionNotice): string {
  return `${storeOrigin}${STORE_SESSION_COMPLETE_ROUTE}?error=${notice}`;
}

/** `complete?code=...` on the store */
export function buildStoreCompleteCodeUrl(storeOrigin: string, code: string): string {
  return `${storeOrigin}${STORE_SESSION_COMPLETE_ROUTE}?code=${encodeURIComponent(code)}`;
}
