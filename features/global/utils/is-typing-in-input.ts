/**
 * Returns true when the user is actively typing in an editable text input.
 * Read-only inputs (e.g. the POS hidden barcode scan input) are excluded so
 * they don't silently swallow keyboard shortcuts.
 */
export function isTypingInInput(): boolean {
  const el = document.activeElement
  if (!el) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'textarea') return !(el as HTMLTextAreaElement).readOnly
  if (tag === 'input') {
    const input = el as HTMLInputElement
    if (input.readOnly) return false
    const textTypes = ['text', 'email', 'password', 'search', 'tel', 'url', 'number', '']
    return textTypes.includes(input.type)
  }
  return false
}
