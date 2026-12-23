import { getTranslations } from 'next-intl/server';

import { AUTH_LOGIN_ROUTE } from '@/features/auth/constants';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Brand } from '@/features/global/components/brand/brand';
import { ContainerInner } from '@/features/global/components/container';
import { CookiePreferencesLink } from '@/features/global/components/cookie-banner/cookie-preferences-link';
import {
  LAYOUT_ABOUT_ROUTE,
  LAYOUT_COOKIES_ROUTE,
  LAYOUT_HOME_ROUTE,
  LAYOUT_PRIVACY_ROUTE,
  LAYOUT_TERMS_ROUTE,
} from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

export async function LandingFooter({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });

  return (
    <BaseSurface asChild grainy rounded="none">
      <footer className="z-50 border-t border-primary/10 bg-card/30 backdrop-blur-sm px-4 w-full py-3 [box-shadow:0_-4px_8px_-2px_oklch(0_0_0/0.12)] dark:[box-shadow:0_-8px_16px_-4px_oklch(0_0_0/0.5)]">
        <ContainerInner className="flex flex-col items-center gap-2 py-2">
          {/* Brand + copyright */}
          <span className="text-sm text-muted-foreground flex items-center gap-1">
            <Brand size='sm' /> - {t('nav.footerRights', { year: new Date().getFullYear() })}
          </span>

          {/* Primary nav links */}
          <div className="flex flex-wrap justify-center gap-4">
            <Link href={LAYOUT_HOME_ROUTE} className="text-sm text-muted-foreground transition-colors hover:text-primary">
              {t('nav.home')}
            </Link>
            <Link href={AUTH_LOGIN_ROUTE} className="text-sm text-muted-foreground transition-colors hover:text-primary">
              {t('nav.access')}
            </Link>
            <Link href={LAYOUT_ABOUT_ROUTE} className="text-sm text-muted-foreground transition-colors hover:text-primary">
              {t('nav.moreInfo')}
            </Link>
          </div>

          {/* Legal links */}
          <div className="flex flex-wrap justify-center gap-4">
            <Link href={LAYOUT_TERMS_ROUTE} className="text-xs text-muted-foreground/70 transition-colors hover:text-primary">
              {t('nav.terms')}
            </Link>
            <Link href={LAYOUT_PRIVACY_ROUTE} className="text-xs text-muted-foreground/70 transition-colors hover:text-primary">
              {t('nav.privacy')}
            </Link>
            <Link href={LAYOUT_COOKIES_ROUTE} className="text-xs text-muted-foreground/70 transition-colors hover:text-primary">
              {t('nav.cookies')}
            </Link>
            <CookiePreferencesLink className="text-xs text-muted-foreground/70 hover:text-primary" />
          </div>
        </ContainerInner>
      </footer>
    </BaseSurface>
  );
}
