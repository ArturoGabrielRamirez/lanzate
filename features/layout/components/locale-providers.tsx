import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

import { ProgressBar } from '@/features/global/components/progress-bar/progress-bar';
import { ThemeProvider } from '@/features/layout/components/theme-provider';
import type { LocaleProvidersProps } from '@/features/layout/types/locale-providers.types';
import { Toaster } from '@/features/shadcn/components/ui/toaster';

/**
 * The providers every localized page needs: URL state (nuqs), the top progress bar (the app's
 * router and keyboard shortcuts rely on it), the theme, translations and toasts.
 *
 * `app/[locale]/layout.tsx` wraps all localized routes in it, and the 404 for URLs that match
 * no route wraps itself in it as well, because that page lives outside `[locale]` yet renders
 * the private shell, which needs all of them.
 */
export function LocaleProviders({ locale, messages, children }: LocaleProvidersProps) {
  return (
    <NuqsAdapter>
      <ProgressBar>
        <ThemeProvider>
          <NextIntlClientProvider locale={locale} messages={messages as AbstractIntlMessages}>
            {children}
            <Toaster
              richColors={true}
              closeButton
              position="top-center"
              swipeDirections={['top', 'left', 'right']}
            />
          </NextIntlClientProvider>
        </ThemeProvider>
      </ProgressBar>
    </NuqsAdapter>
  );
}
