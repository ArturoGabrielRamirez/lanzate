/**
 * Reads the Supabase session cookie (`sb-<project>-auth-token`, whole or in fragments `.0`, `.1`, ...) out of a
 * `document.cookie` string and returns `user.id`, or `null`. The cookie is not httpOnly and is read without
 * validating it: it only tells who was signed in on this device (the token may be expired).
 *
 * `@supabase/ssr` writes `base64-` + base64url(JSON) (older versions wrote plain JSON), URL-encoded, and splits it
 * in fragments when it is too long (without cutting an escape sequence in half).
 */

const SESSION_COOKIE_NAME = /^(sb-[^=;\s]+-auth-token)(?:\.(\d+))?$/
const BASE64_PREFIX = 'base64-'

interface CookiePart {
  base: string
  /** `null` for the whole cookie, the fragment number otherwise. */
  index: number | null
  value: string
}

function parseSessionCookies(cookieString: string): CookiePart[] {
  const parts: CookiePart[] = []

  for (const raw of cookieString.split(';')) {
    const separator = raw.indexOf('=')

    if (separator === -1) {
      continue
    }

    const name = raw.slice(0, separator).trim()
    const value = raw.slice(separator + 1).trim()
    const match = SESSION_COOKIE_NAME.exec(name)

    if (match && value.length > 0) {
      parts.push({ base: match[1], index: match[2] === undefined ? null : Number(match[2]), value })
    }
  }

  return parts
}

function decodeBase64Url(text: string): string {
  const normalized = text.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))

  return new TextDecoder().decode(bytes)
}

function safeDecodeUri(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

function extractUserId(rawValue: string): string | null {
  try {
    const decoded = safeDecodeUri(rawValue)
    const json = decoded.startsWith(BASE64_PREFIX) ? decodeBase64Url(decoded.slice(BASE64_PREFIX.length)) : decoded
    const session = JSON.parse(json) as { user?: { id?: unknown } } | null
    const id = session?.user?.id

    return typeof id === 'string' && id.length > 0 ? id : null
  } catch {
    return null
  }
}

export function readSupabaseAuthCookieUserId(cookieString: string): string | null {
  const groups = new Map<string, CookiePart[]>()

  for (const part of parseSessionCookies(cookieString)) {
    groups.set(part.base, [...(groups.get(part.base) ?? []), part])
  }

  for (const parts of groups.values()) {
    const whole = parts.find((part) => part.index === null)
    const rawValue = whole
      ? whole.value
      : parts
          .filter((part) => part.index !== null)
          .sort((a, b) => (a.index as number) - (b.index as number))
          .map((part) => part.value)
          .join('')
    const userId = extractUserId(rawValue)

    if (userId) {
      return userId
    }
  }

  return null
}
