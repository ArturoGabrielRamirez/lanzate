/**
 * Store Session Code
 *
 * The sealed code that travels from the root to a store in the session
 * handoff. It carries a Supabase `hashed_token` (a one-use credential), so it
 * is encrypted (AES-256-GCM) and not only signed: the GCM tag is the
 * signature, any changed byte fails the opening. The key comes from
 * AUTH_HANDOFF_SECRET through HKDF-SHA256.
 *
 * Never log or throw with the secret, the keys, the token or the state in the
 * message. Server only (node:crypto).
 */
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from 'crypto';

import {
  STORE_SESSION_BASE64URL_PATTERN,
  STORE_SESSION_CODE_AAD,
  STORE_SESSION_CODE_IV_LENGTH,
  STORE_SESSION_CODE_PREFIX,
  STORE_SESSION_CODE_TAG_LENGTH,
  STORE_SESSION_KEY_INFO,
  STORE_SESSION_SECRET_MIN_LENGTH,
} from '@/features/auth/constants/store-session.constants';
import type {
  OpenStoreSessionCodeResult,
  StoreSessionCodePayload,
  StoreSessionKeys,
} from '@/features/auth/types/store-session.types';


/** Keys from AUTH_HANDOFF_SECRET, or null when it is missing or shorter than 32 characters. Never throws */
export function getStoreSessionKeys(): StoreSessionKeys | null {
  const secret = process.env.AUTH_HANDOFF_SECRET;
  if (!secret || secret.length < STORE_SESSION_SECRET_MIN_LENGTH) return null;
  try {
    // Empty salt on purpose: the secret is already random and high entropy;
    // HKDF only separates uses and versions the key.
    const derived = hkdfSync('sha256', Buffer.from(secret, 'utf8'), Buffer.alloc(0), STORE_SESSION_KEY_INFO, 32);
    return { encryptionKey: Buffer.from(derived) };
  } catch {
    return null;
  }
}

/** Encrypt and authenticate the payload: `v1.` + base64url(iv || ciphertext || tag) */
export function sealStoreSessionCode(payload: StoreSessionCodePayload, keys: StoreSessionKeys): string {
  const iv = randomBytes(STORE_SESSION_CODE_IV_LENGTH);
  const cipher = createCipheriv('aes-256-gcm', keys.encryptionKey, iv, { authTagLength: STORE_SESSION_CODE_TAG_LENGTH });
  cipher.setAAD(Buffer.from(STORE_SESSION_CODE_AAD, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${STORE_SESSION_CODE_PREFIX}${Buffer.concat([iv, encrypted, tag]).toString('base64url')}`;
}

function isPayload(value: unknown): value is StoreSessionCodePayload {
  if (!value || typeof value !== 'object') return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.h === 'string' &&
    typeof p.sh === 'string' &&
    typeof p.th === 'string' &&
    typeof p.uid === 'string' &&
    typeof p.n === 'string' &&
    typeof p.l === 'string' &&
    typeof p.iat === 'number' &&
    typeof p.exp === 'number'
  );
}

/**
 * Open a sealed code. An expired code opens (`expired: true`) so `complete`
 * can read the token and burn it. `now` is ms since the epoch.
 */
export function openStoreSessionCode(
  code: string,
  keys: StoreSessionKeys,
  now: number,
): OpenStoreSessionCodeResult {
  if (typeof code !== 'string' || !code.startsWith(STORE_SESSION_CODE_PREFIX)) {
    return { ok: false, reason: 'malformed' };
  }
  const body = code.slice(STORE_SESSION_CODE_PREFIX.length);
  if (!body || !STORE_SESSION_BASE64URL_PATTERN.test(body)) return { ok: false, reason: 'malformed' };

  const raw = Buffer.from(body, 'base64url');
  // iv + at least 1 byte of ciphertext + tag
  if (raw.length <= STORE_SESSION_CODE_IV_LENGTH + STORE_SESSION_CODE_TAG_LENGTH) return { ok: false, reason: 'malformed' };
  // Not the canonical encoding (e.g. altered trailing bits): reject
  if (raw.toString('base64url') !== body) return { ok: false, reason: 'bad_signature' };

  let plain: string;
  try {
    const iv = raw.subarray(0, STORE_SESSION_CODE_IV_LENGTH);
    const tag = raw.subarray(raw.length - STORE_SESSION_CODE_TAG_LENGTH);
    const encrypted = raw.subarray(STORE_SESSION_CODE_IV_LENGTH, raw.length - STORE_SESSION_CODE_TAG_LENGTH);
    const decipher = createDecipheriv('aes-256-gcm', keys.encryptionKey, iv, { authTagLength: STORE_SESSION_CODE_TAG_LENGTH });
    decipher.setAAD(Buffer.from(STORE_SESSION_CODE_AAD, 'utf8'));
    decipher.setAuthTag(tag);
    plain = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch {
    return { ok: false, reason: 'bad_signature' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(plain);
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (!isPayload(parsed)) return { ok: false, reason: 'malformed' };

  return { ok: true, payload: parsed, expired: now > parsed.exp };
}

/** A fresh `state`: 32 random bytes, base64url (43 characters) */
export function generateStoreSessionState(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 of the state, base64url (43 characters). Only this travels to the root */
export function hashStoreSessionState(state: string): string {
  return createHash('sha256').update(state, 'utf8').digest('base64url');
}

/** Whether the cookie's state matches the hash from the code (constant time) */
export function storeSessionStateMatches(state: string, hash: string): boolean {
  const actual = Buffer.from(hashStoreSessionState(state), 'utf8');
  const expected = Buffer.from(hash, 'utf8');
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
