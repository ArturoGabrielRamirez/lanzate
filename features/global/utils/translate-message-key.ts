/**
 * Translates a response/validation message when it looks like an i18n key.
 *
 * If the value does not look like a key or translation fails, it falls back
 * to the original value (or the provided fallback).
 */

/**
 * Safely translates a key, returning a fallback string if the key is missing
 * or throws (e.g. key not found in the message catalog).
 */
export function safeTranslate(
  t: (key: string) => string,
  key: string,
  fallback: string,
): string {
  try {
    return t(key);
  } catch {
    return fallback;
  }
}

import type { MessageValues } from "@/features/global/types";

export function translateMessageKey(
  message: string | null | undefined,
  t: (key: string, values?: MessageValues) => string,
  fallback: string,
  values?: MessageValues
): string {
  if (!message) return fallback;

  if (!isLikelyMessageKey(message)) {
    return message;
  }

  try {
    const translated = t(message, values);
    return translated || fallback;
  } catch {
    return message || fallback;
  }
}

function isLikelyMessageKey(value: string): boolean {
  return /^[a-z0-9]+(?:[._-][a-z0-9]+)+$/i.test(value);
}

