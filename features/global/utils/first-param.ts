/** A URL value: the first one when repeated (`?a=1&a=2`). */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
