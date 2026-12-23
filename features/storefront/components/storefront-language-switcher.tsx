'use client'

/**
 * StorefrontLanguageSwitcher
 *
 * Same locale-switch logic as the admin's LanguageSwitcher, themed to the
 * store's --sf-* palette instead of the app's fixed primary color.
 */

import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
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
    <StorefrontButton
      type="button"
      variant="ghost"
      size="icon"
      onClick={switchLocale}
      aria-label={switchLabel}
      title={switchLabel}
      className="text-xs font-semibold uppercase"
    >
      {currentLocale}
    </StorefrontButton>
  )
}
