/**
 * Utility functions for SubscriptionStatusCard component
 *
 * Contains helper functions for formatting dates and mapping status to UI variants.
 */

import type { BadgeVariant } from '@/features/global/types/badge.types';

/**
 * Formats a date for locale display
 *
 * @param date - Date to format or null
 * @param fallback - String to return when date is null
 * @param locale - Intl locale for formatting (defaults to `es-AR`)
 * @returns Formatted date string or fallback
 */
export function formatDateForArgentina(
  date: Date | null,
  fallback: string,
  locale: string = "es-AR"
): string {
  if (!date) return fallback;

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeStyle: "short"
  }).format(date);
}

/**
 * Maps subscription status to Badge variant
 *
 * @param status - Subscription status string
 * @returns Badge variant for styling
 */
export function getStatusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'AUTHORIZED': return 'success';
    case 'PENDING': return 'warning';
    case 'CANCELLED': return 'danger';
    case 'PAUSED': return 'muted';
    default: return 'muted';
  }
}
