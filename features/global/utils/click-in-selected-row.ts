/** Clicks the button marked with `attribute` inside the row picked with the arrow keys. */
export function clickInSelectedRow(attribute: string): boolean {
  const row = document.querySelector('[data-kb-selected="true"]');
  const button = row?.querySelector<HTMLElement>(`[${attribute}]`);
  button?.click();
  return Boolean(button);
}
