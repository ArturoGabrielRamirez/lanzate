/**
 * `true` when a `document.cookie` string carries a Supabase session cookie: `sb-<project>-auth-token`, whole or
 * in fragments (`.0`, `.1`, ...), as `@supabase/ssr` writes it. The `-code-verifier` cookie of an OAuth flow in
 * progress is not a session. The cookie is not httpOnly; this only checks that it exists, it does not validate it.
 */
const SESSION_COOKIE_NAME = /^sb-[^=;\s]+-auth-token(\.\d+)?$/

export function hasSupabaseSessionCookie(cookieString: string): boolean {
  return cookieString.split(';').some((part) => {
    const separator = part.indexOf('=')
    const name = (separator === -1 ? part : part.slice(0, separator)).trim()
    const value = separator === -1 ? '' : part.slice(separator + 1).trim()

    return value.length > 0 && SESSION_COOKIE_NAME.test(name)
  })
}
