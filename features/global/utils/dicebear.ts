/** Builds a DiceBear v9.x SVG URL for a given style and email seed. */
export function buildDicebearUrl(style: string, email: string): string {
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(email)}`;
}
