const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
};

/**
 * Turns the HTML of a platform's product description into plain text: block tags (`<br>`, `</p>`, `</li>`,
 * `</div>`, headings) become line breaks, every other tag is dropped and the common entities are decoded.
 * Text with no HTML comes back unchanged (trimmed).
 */
export function stripHtml(html: string): string {
  if (!/[<&]/.test(html)) return html.trim();

  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? entity)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
