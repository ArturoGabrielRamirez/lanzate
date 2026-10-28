/**
 * Date Formatting Utilities
 *
 * Utilities for formatting dates in a consistent, i18n-friendly way.
 * Server-side calculations prevent hydration mismatches and ensure
 * consistent timestamps across server and client.
 */

import { formatDistanceToNow } from 'date-fns';
import { enUS, es as esLocale } from 'date-fns/locale';

/**
 * Format a date as a relative time string (e.g., "hace 2 días", "in 3 hours")
 *
 * This function should be called server-side to ensure consistency
 * and avoid hydration mismatches from Date.now() called during render.
 *
 * @param date - The date to format
 * @param locale - The locale to use (default: 'es')
 * @returns Formatted relative time string
 */
export function formatRelativeDate(
  date: Date,
  locale: string = 'es'
): string {
  const now = new Date();
  const diffInMs = date.getTime() - now.getTime();
  const diffInDays = Math.ceil(diffInMs / (1000 * 60 * 60 * 24));

  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  return formatter.format(diffInDays, 'day');
}

/**
 * Format how long ago a date was (e.g., "hace 9 días", "9 days ago") in the given locale.
 *
 * @param date - The date to compare against now
 * @param locale - 'es' or 'en' (the app locales); anything else falls back to English
 * @returns Formatted time-ago string with suffix
 */
export function formatTimeAgo(date: Date | string, locale: string = 'es'): string {
  return formatDistanceToNow(new Date(date), {
    addSuffix: true,
    locale: locale === 'es' ? esLocale : enUS,
  });
}

/**
 * Format a date as an absolute string (e.g., "15 de febrero de 2025")
 *
 * @param date - The date to format
 * @param locale - The locale to use (default: 'es')
 * @returns Formatted absolute date string
 */
export function formatAbsoluteDate(
  date: Date,
  locale: string = 'es'
): string {
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Format a date as a short absolute string (e.g., "15 feb. 2025")
 * Suitable for tables and compact UI where full month names are too wide.
 *
 * @param date - The date to format (Date or ISO string)
 * @param locale - The locale to use (default: 'es-AR')
 * @returns Formatted short date string
 */
export function formatShortDate(
  date: Date | string,
  locale: string = 'es-AR'
): string {
  return new Date(date).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Format a date with time (e.g., "15 de febrero de 2025, 10:30")
 *
 * @param date - The date to format
 * @param locale - The locale to use (default: 'es')
 * @returns Formatted date and time string
 */
export function formatDateTime(
  date: Date,
  locale: string = 'es'
): string {
  return date.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
