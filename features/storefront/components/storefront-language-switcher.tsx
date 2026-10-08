'use client'

/**
 * StorefrontLanguageSwitcher
 *
 * Same locale-switch logic as the admin's LanguageSwitcher, themed to the
 * store's --sf-* palette instead of the app's fixed primary color.
 */

import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { type Locale, routing } from '@/i18n/routing'

export function StorefrontLanguageSwitcher() {
  const router = useRouter()
  const pathname = usePathname()
  const t = useTranslations('layout.languageSwitcher')

  const getCurrentLocale = (): 'es' | 'en' => {
    const segments = pathname.split('/')
    const locale = segments[1]
    return routing.locales.includes(locale as Locale) ? (locale as Locale) : 'en'
  }

  const currentLocale = getCurrentLocale()
  const nextLocale = currentLocale === 'es' ? 'en' : 'es'
  const nextLanguageLabel = nextLocale === 'es' ? t('spanish') : t('english')
  const switchLabel = t('switchTo', { language: nextLanguageLabel })

  function switchLocale() {
    const segments = pathname.split('/')
    segments[1] = nextLocale
    router.push(segments.join('/'))
  }

  return (
    <button
      type="button"
      onClick={switchLocale}
      aria-label={switchLabel}
      title={switchLabel}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-semibold uppercase transition-colors hover:bg-[color-mix(in_srgb,var(--sf-text)_8%,transparent)]"
      style={{ color: 'var(--sf-text)' }}
    >
      {currentLocale}
    </button>
  )
}
