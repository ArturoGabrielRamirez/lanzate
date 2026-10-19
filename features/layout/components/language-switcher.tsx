'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Button } from "@/features/global/components/button/button";
import { type Locale, routing } from '@/i18n/routing';

function LanguageSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations('layout.languageSwitcher');

  const getCurrentLocale = (): 'es' | 'en' => {
    const segments = pathname.split('/');
    const locale = segments[1];
    return routing.locales.includes(locale as Locale) ? locale as Locale : 'en';
  };

  const currentLocale = getCurrentLocale();
  const nextLocale = currentLocale === 'es' ? 'en' : 'es';
  const nextLanguageLabel = nextLocale === 'es' ? t('spanish') : t('english');
  const switchLabel = t('switchTo', { language: nextLanguageLabel });

  const switchLocale = () => {
    const segments = pathname.split('/');
    segments[1] = nextLocale;
    const newPath = segments.join('/');
    router.push(newPath);
  };

  return (
    <Button
      variant="default"
      size="icon"
      onClick={switchLocale}
      aria-label={switchLabel}
      title={switchLabel}
      tooltip={switchLabel}
    >
      <div className="flex items-center justify-center gap-1">
        <span className="text-xs font-semibold uppercase font-mono">
          {currentLocale}
        </span>
      </div>
    </Button>
  );
}

export { LanguageSwitcher };
