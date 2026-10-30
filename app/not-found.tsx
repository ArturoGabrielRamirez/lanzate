import { NextIntlClientProvider } from "next-intl"
import { getLocale, getMessages } from "next-intl/server"

import { NotFoundState } from "@/features/global/components/not-found-state/not-found-state"

/**
 * 404 for URLs that match no route at all (for example /es/algo-raro). Those never reach
 * `app/[locale]/not-found.tsx`, so this one renders under the root layout, which has no
 * translations provider: it brings its own, with just the strings the screen needs.
 */
export default async function RootNotFound() {
  const locale = await getLocale()
  const messages = await getMessages({ locale })

  return (
    <NextIntlClientProvider locale={locale} messages={{ global: { notFoundState: messages.global.notFoundState } }}>
      <NotFoundState />
    </NextIntlClientProvider>
  )
}
