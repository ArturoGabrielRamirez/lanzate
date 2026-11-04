import { getLocale, getMessages } from "next-intl/server"

import { AUTH_DASHBOARD_ROUTE } from "@/features/auth/constants"
import { NotFoundState } from "@/features/global/components/not-found-state/not-found-state"
import { LocaleProviders } from "@/features/layout/components/locale-providers"
import { PrivateShell } from "@/features/layout/components/private-shell"
import { PublicShell } from "@/features/layout/components/public-shell"
import { createClient } from "@/lib/supabase/server"

/**
 * 404 for URLs that match no route at all (for example /es/algo-raro). Those never reach
 * `app/[locale]/not-found.tsx`, so this one renders under the root layout, which has none of the
 * localized providers (translations, progress bar, URL state, toasts): it brings them with
 * LocaleProviders, the same ones `[locale]/layout.tsx` uses.
 *
 * It wears the same shell as the rest of the app: a signed-in person sees it inside the
 * private shell (header, menu, shortcuts, assistant) with a way back to the dashboard; anyone
 * else sees it inside the public shell (landing header and footer) with a way back to the landing.
 */
export default async function RootNotFound() {
  const locale = await getLocale()
  const messages = await getMessages({ locale })

  let isAuthenticated = false
  try {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    isAuthenticated = Boolean(data.user)
  } catch {
    // Non-fatal: fall back to the public shell so the 404 still renders
  }

  return (
    <LocaleProviders locale={locale} messages={messages}>
      {isAuthenticated ? (
        <PrivateShell locale={locale}>
          <NotFoundState homeHref={AUTH_DASHBOARD_ROUTE} homeLabelKey="backToDashboard" />
        </PrivateShell>
      ) : (
        <PublicShell>
          <NotFoundState />
        </PublicShell>
      )}
    </LocaleProviders>
  )
}
