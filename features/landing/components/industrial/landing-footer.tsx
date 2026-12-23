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
import { cn } from '@/features/shadcn/utils/cn';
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

/** Width frame of both rows: the landing's 1280px sheet with its bounding rules. */
const DEFAULT_CONTENT_CLASSNAME = 'max-w-[1280px] border-x border-border px-4 md:px-10 lg:px-16';

interface IndustrialLandingFooterProps {
  /**
   * Override for the width frame of both rows (the max-width, side rules and side padding), for
   * pages whose body is not built on the landing's 1280px sheet. Same idea as the header's prop.
   */
  contentClassName?: string;
}

const LINK = 'text-sm text-muted-foreground transition-colors hover:text-primary';

/**
 * The site's global footer, closing the technical-drawing register the
 * header opens: a three-field title block (brand, index, legal), then a
 * tag/rev bar that mirrors the sheet's own top strip. Borders run edge to
 * edge (site chrome); both rows center their content to the sections' width.
 */
export function IndustrialLandingFooter({ contentClassName }: IndustrialLandingFooterProps = {}) {
  const tNav = useTranslations('landingV2.nav');
  const tFrame = useTranslations('landingV2.frame');
  const tCommon = useTranslations('nav');
  const frameClassName = contentClassName ?? DEFAULT_CONTENT_CLASSNAME;

  return (
    <footer className="w-full border-t border-border bg-card/95 backdrop-blur-sm">
      <div className={cn('mx-auto grid w-full gap-10 py-12 md:grid-cols-3 md:py-16', frameClassName)}>
        <div className="flex flex-col gap-4">
          <Brand size="sm" />
          <Text size="xs" className="max-w-xs">{tCommon('footerRights', { year: new Date().getFullYear() })}</Text>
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
        <div className={cn('mx-auto flex w-full items-center justify-between py-5 font-mono text-[11px] tracking-wide text-muted-foreground', frameClassName)}>
          <span>{tFrame('tag')}</span>
          <span>{tFrame('rev')}</span>
        </div>
      </div>
    </footer>
  );
}
