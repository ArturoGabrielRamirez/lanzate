/**
 * WhatsApp Bot Feature Constants
 *
 * Centralized configuration values for the Navi WhatsApp bot.
 */

/**
 * Session expiry window in milliseconds (24 hours).
 * Sessions older than this are considered expired for re-identification purposes,
 * but the records are never deleted — only the store context is reused.
 */
export const SESSION_EXPIRY_MS = 24 * 60 * 60 * 1000;

/**
 * Number of most-recent messages included in the WhatsApp context window.
 * Kept lower than the in-app limit to reduce token costs on the shared number.
 */
export const MAX_HISTORY_MESSAGES = 10;

/**
 * WhatsApp text message hard limit (characters).
 * Messages exceeding this are truncated before sending.
 */
export const WHATSAPP_TEXT_MAX_LENGTH = 4096;

/**
 * Sent when an incoming message cannot be matched to any store.
 * Instructs the customer to include the store subdomain.
 */
export const ONBOARDING_MESSAGE =
  '¡Hola! Soy Navi, el asistente de Lanzate 🚀 Para ayudarte necesito saber de qué tienda querés consultar. Escribime el subdominio de la tienda (por ejemplo: *mi-tienda*).';

/**
 * Sent when the store owner has exceeded their monthly AI quota.
 */
export const QUOTA_EXCEEDED_MESSAGE =
  'Lo sentimos, esta tienda alcanzó el límite de consultas del mes. El dueño puede actualizar su plan en Lanzate para continuar.';

/**
 * Sent when a subdomain is provided but no matching store is found.
 */
export const STORE_NOT_FOUND_MESSAGE =
  'No encontré ninguna tienda con ese subdominio. Verificá que esté escrito correctamente y volvé a intentarlo.';

/** Base URL for WhatsApp deep links. */
export const WHATSAPP_DEEP_LINK_BASE = 'https://wa.me';

/** Valid store subdomain token pattern used to extract the store from an inbound message. */
export const SUBDOMAIN_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
