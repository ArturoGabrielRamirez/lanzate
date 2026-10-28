'use client';

import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { Brand } from '@/features/global/components/brand/brand';
import { Button } from '@/features/global/components/button/button';
import { LanguageSwitcher } from '@/features/layout/components/language-switcher';
import { ThemeToggle } from '@/features/layout/components/theme-toggle';
import { LAYOUT_HOME_ROUTE } from '@/features/layout/constants/routes';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

const NAV_ANCHORS = [
  { key: 'benefits', hash: '#beneficios' },
  { key: 'system', hash: '#sistema' },
  { key: 'intelligence', hash: '#navi' },
  { key: 'flow', hash: '#flujo' },
  { key: 'tagline', hash: '#declaracion' },
  { key: 'team', hash: '#equipo' },
  { key: 'contact', hash: '#contacto' },
] as const;

interface IndustrialLandingHeaderProps {
  /**
   * Override for the header's content-width wrapper. Defaults to the
   * landing page's fixed 1280px "sheet" frame (plus its bounding border-x
   * rules) so every (public) page lines up with the landing sections. Pass
   * a different width (e.g. "container px-4") on pages whose body isn't
   * built on that frame — the default border-x rules come along with the
   * default frame only, since they have nothing to line up with otherwise.
   */
  contentClassName?: string;
}

/**
 * The site's global header, styled as a technical-drawing title block: brand
 * on the left, a numbered index of the home sheet's sections in the middle,
 * locale/theme and a single CTA on the right. The bar itself runs edge to
 * edge (it is the site chrome); its content is centered to the same
 * max-width as every section so the rule under it lines up with the sheet.
 */
export function IndustrialLandingHeader({ contentClassName }: IndustrialLandingHeaderProps = {}) {
  const tNav = useTranslations('landingV2.nav');
  const tCommon = useTranslations('nav');

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur-sm">
      <div
        className={cn(
          'mx-auto flex w-full items-center justify-between gap-4 py-4',
          contentClassName ?? 'max-w-[1280px] border-x border-border px-4 md:px-10 lg:px-16',
        )}
      >
        <Link href={LAYOUT_HOME_ROUTE} className="shrink-0">
          <Brand size="sm" />
        </Link>

        <nav aria-label="Site index" className="hidden items-center gap-5 lg:flex">
          {NAV_ANCHORS.map((item, index) => (
            <Link
              key={item.key}
              href={`${LAYOUT_HOME_ROUTE}${item.hash}`}
              className="group flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wide text-muted-foreground transition-colors hover:text-primary"
            >
              <span className="text-primary/50 group-hover:text-primary">{String(index + 1).padStart(2, '0')}</span>
              {tNav(item.key)}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex sm:items-center sm:gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          <Button size="default" variant="default">
            <Link href={AUTH_DASHBOARD_ROUTE} className="flex items-center gap-1.5">
              {tCommon('access')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
