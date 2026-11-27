'use client';

import { useTranslations } from 'next-intl';

import { AUTH_LOGIN_ROUTE } from '@/features/auth/constants';
import { Brand } from '@/features/global/components/brand/brand';
import { CookiePreferencesLink } from '@/features/global/components/cookie-banner/cookie-preferences-link';
import { Text } from '@/features/global/components/typography/text/text';
import {
  LAYOUT_ABOUT_ROUTE,
  LAYOUT_COOKIES_ROUTE,
  LAYOUT_HOME_ROUTE,
  LAYOUT_PRIVACY_ROUTE,
  LAYOUT_TERMS_ROUTE,
} from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

const NAV_ANCHORS = [
  { key: 'hero', hash: '' },
  { key: 'benefits', hash: '#beneficios' },
  { key: 'system', hash: '#sistema' },
  { key: 'intelligence', hash: '#navi' },
  { key: 'flow', hash: '#flujo' },
  { key: 'tagline', hash: '#declaracion' },
  { key: 'team', hash: '#equipo' },
  { key: 'contact', hash: '#contacto' },
] as const;

const LINK = 'text-sm text-muted-foreground transition-colors hover:text-primary';

/**
 * The site's global footer, closing the technical-drawing register the
 * header opens: a three-field title block (brand, index, legal), then a
 * tag/rev bar that mirrors the sheet's own top strip. Borders run edge to
 * edge (site chrome); both rows center their content to the sections' width.
 */
export function IndustrialLandingFooter() {
  const tNav = useTranslations('landingV2.nav');
  const tFrame = useTranslations('landingV2.frame');
  const tCommon = useTranslations('nav');

  return (
    <footer className="w-full border-t border-border bg-card/95 backdrop-blur-sm">
      <div className="mx-auto grid w-full max-w-[1280px] gap-10 border-x border-border px-4 py-12 md:grid-cols-3 md:px-10 md:py-16 lg:px-16">
        <div className="flex flex-col gap-4">
          <Brand size="sm" />
          <p className="max-w-xs text-sm text-muted-foreground">{tCommon('footerRights', { year: new Date().getFullYear() })}</p>
        </div>

        <div>
          <Text size="eyebrow" tone="primary" className="mb-4">Index</Text>
          <ul className="flex flex-col gap-2.5">
            {NAV_ANCHORS.map((item) => (
              <li key={item.key}>
                <Link href={`${LAYOUT_HOME_ROUTE}${item.hash}`} className={LINK}>
                  {tNav(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <Text size="eyebrow" tone="primary" className="mb-4">Legal</Text>
          <ul className="flex flex-col gap-2.5">
            <li>
              <Link href={AUTH_LOGIN_ROUTE} className={LINK}>
                {tCommon('access')}
              </Link>
            </li>
            <li>
              <Link href={LAYOUT_ABOUT_ROUTE} className={LINK}>
                {tCommon('moreInfo')}
              </Link>
            </li>
            <li>
              <Link href={LAYOUT_TERMS_ROUTE} className={LINK}>
                {tCommon('terms')}
              </Link>
            </li>
            <li>
              <Link href={LAYOUT_PRIVACY_ROUTE} className={LINK}>
                {tCommon('privacy')}
              </Link>
            </li>
            <li>
              <Link href={LAYOUT_COOKIES_ROUTE} className={LINK}>
                {tCommon('cookies')}
              </Link>
            </li>
            <li>
              <CookiePreferencesLink className="text-sm text-muted-foreground hover:text-primary" />
            </li>
          </ul>
        </div>
      </div>

      <div className="w-full border-t border-border">
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between border-x border-border px-4 py-5 font-mono text-[11px] tracking-wide text-muted-foreground md:px-10 lg:px-16">
          <span>{tFrame('tag')}</span>
          <span>{tFrame('rev')}</span>
        </div>
      </div>
    </footer>
  );
}
