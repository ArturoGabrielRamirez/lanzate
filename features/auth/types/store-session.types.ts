import type { STORE_SESSION_NOTICES, STORE_SESSION_RATE_SCOPES } from '@/features/auth/constants/store-session.constants';

export type StoreSessionNotice = (typeof STORE_SESSION_NOTICES)[number];

export type StoreSessionRateScope = (typeof STORE_SESSION_RATE_SCOPES)[keyof typeof STORE_SESSION_RATE_SCOPES];

/** Keys derived from AUTH_HANDOFF_SECRET */
export interface StoreSessionKeys {
  encryptionKey: Buffer;
}

/** A store host that passed parseStoreHost (host is normalized) */
export interface StoreHost {
  subdomain: string;
  host: string;
  origin: string;
}

/** The public bits of a visible store shown on the login (never ids, owner or tax data) */
export interface StoreLoginContextData {
  name: string;
  logoUrl: string | null;
  /** Raw JSON as stored; the banner narrows it to crop coordinates */
  logoCrop: unknown | null;
}

/** Props of the banner that shows the store on the login, signup and terms pages */
export interface StoreLoginContextBannerProps {
  context: StoreLoginContextData;
  /** Already translated: "Signing in to {store}" */
  label: string;
}

/** What the sealed code carries. Times are in ms since the epoch */
export interface StoreSessionCodePayload {
  /** normalized host of the destination store */
  h: string;
  /** SHA-256 (base64url) of the state */
  sh: string;
  /** Supabase hashed_token (a one-use credential) */
  th: string;
  /** Supabase user id */
  uid: string;
  /** path to go back to in the store */
  n: string;
  /** locale */
  l: string;
  iat: number;
  exp: number;
}

export type OpenStoreSessionCodeResult =
  | { ok: true; payload: StoreSessionCodePayload; expired: boolean }
  | { ok: false; reason: 'malformed' | 'bad_signature' };

export type GenerateStoreSessionTokenResult =
  | { ok: true; hashedToken: string; userId: string }
  | { ok: false; reason: 'rate_limited' | 'error' };

/** What a step decided; the route applies it. `location` may be relative to the app root */
export interface StoreSessionDecision {
  location: string;
  setStateCookie?: string;
  clearStateCookie?: boolean;
  /** Delete the "signed out on purpose" mark (the handoff ended well) */
  clearLogoutMark?: boolean;
}

/** Raw query of a request, before validation */
export type StoreSessionRawQuery = Record<string, string | undefined>;

export interface StartStoreSessionInput {
  requestHost: string;
  requestOrigin: string;
  query: StoreSessionRawQuery;
  now: number;
  /** The store has the "signed out on purpose" mark: `issue` is asked to let the person choose */
  logoutMark: boolean;
}

export interface IssueStoreSessionInput {
  requestHost: string;
  query: StoreSessionRawQuery;
  now: number;
}

export interface CompleteStoreSessionInput {
  requestHost: string;
  query: StoreSessionRawQuery;
  stateCookie: string | null;
  now: number;
}

export interface StoreSessionHostOptions {
  /** defaults to NEXT_PUBLIC_APP_URL */
  appUrl?: string;
  /** defaults to ROOT_DOMAIN (NEXT_PUBLIC_ROOT_DOMAIN) */
  rootDomain?: string;
}

export interface StoreSessionRequestBase {
  host: string;
  origin: string;
  /** diagnostic only: request.url host differs from the header host */
  headerMismatch: boolean;
}

/** What the "Continue as..." screen draws (all addresses are built and validated on the server) */
export interface StoreContinueView {
  store: StoreLoginContextData;
  account: {
    username: string;
    /** Null for accounts without an email (e.g. Facebook): the line is not drawn */
    email: string | null;
    avatarUrl: string | null;
  };
  /** `issue` without `choose`: continuing hands the session over */
  continueUrl: string;
  /** Login (or signup) of the root that comes back to `issue` without `choose` */
  loginUrl: string;
  /** Home of the store, to cancel without touching anything */
  backToStoreUrl: string;
  locale: string;
}

export type StoreContinueViewResult = { redirect: string } | { view: StoreContinueView };

/** Props of the client part of the "Continue as..." screen */
export interface StoreContinueActionsProps {
  loginUrl: string;
  storeName: string;
}
