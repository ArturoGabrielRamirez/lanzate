import { getTranslations } from 'next-intl/server';

import { AUTH_LOGIN_ROUTE } from '@/features/auth/constants';
import { Brand } from '@/features/global/components/brand/brand';
import { ContainerInner } from '@/features/global/components/container';
import { LAYOUT_HOME_ROUTE } from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

export async function LandingFooter({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });

  return (
    <footer className="z-50 border-t border-primary/10 bg-card/30 backdrop-blur-sm h-16 px-4 w-full py-3">
      <ContainerInner className="flex flex-col items-center md:justify-between md:flex-row h-full gap-0 justify-center">
        <div className="text-center md:text-left">
          <span className="text-sm text-muted-foreground flex items-center gap-1">
            <Brand size='sm'/> - {t('nav.footerRights', { year: new Date().getFullYear() })}
          </span>
        </div>
        <div className="flex gap-6">
          <Link href={LAYOUT_HOME_ROUTE} className="text-sm text-muted-foreground transition-colors hover:text-primary">
            {t('nav.home')}
          </Link>
          <Link href={AUTH_LOGIN_ROUTE} className="text-sm text-muted-foreground transition-colors hover:text-primary">
            {t('nav.access')}
          </Link>
          <span className="text-sm text-muted-foreground/50 cursor-not-allowed" title={t('nav.comingSoon')}>
            {t('nav.moreInfo')}
          </span>
        </div>
      </ContainerInner>
    </footer>
  );
}
