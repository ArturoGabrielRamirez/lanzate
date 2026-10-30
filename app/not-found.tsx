import { NextIntlClientProvider } from "next-intl"
import { getLocale, getMessages } from "next-intl/server"
import { NextStepProvider } from "nextstepjs"

import { AUTH_DASHBOARD_ROUTE } from "@/features/auth/constants"
import { NotFoundState } from "@/features/global/components/not-found-state/not-found-state"
import { IndustrialLandingHeader } from "@/features/landing/components/industrial/landing-header"
import { MinimalAppHeader } from "@/features/user-profile/components/minimal-app-header"
import { createClient } from "@/lib/supabase/server"

/**
 * 404 for URLs that match no route at all (for example /es/algo-raro). Those never reach
 * `app/[locale]/not-found.tsx`, so this one renders under the root layout, which has no
 * translations provider: it brings its own.
 *
 * It uses the same chrome choice as `/u`: a signed-in person gets the app header and a way
 * back to the dashboard; anyone else gets the landing header and a way back to the landing.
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
    // Non-fatal: fall back to the anonymous chrome so the 404 still renders
  }

  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      {/* The avatar menu in MinimalAppHeader reads the onboarding tour, which needs this provider. */}
      <NextStepProvider>
        {isAuthenticated ? <MinimalAppHeader /> : <IndustrialLandingHeader contentClassName="container px-4" />}
        <main className="z-1 flex grow">
          {isAuthenticated ? (
            <NotFoundState homeHref={AUTH_DASHBOARD_ROUTE} homeLabelKey="backToDashboard" />
          ) : (
            <NotFoundState />
          )}
        </main>
      </NextStepProvider>
    </NextIntlClientProvider>
  )
}
