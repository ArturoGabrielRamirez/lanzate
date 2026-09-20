/**
 * Builds a safe, human-readable filename for a downloaded flyer PNG.
 *
 * Normalizes accents, strips special characters, and slugifies the event name.
 * Result is always prefixed with "flyer-" and capped at 40 characters before extension.
 */
export function buildFlyerFilename(eventName: string): string {
  const safe = eventName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `flyer-${safe}.png`;
}
