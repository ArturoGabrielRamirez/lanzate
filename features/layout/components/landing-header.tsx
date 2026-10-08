
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Brand } from '@/features/global/components/brand/brand';
import { ContainerInner } from '@/features/global/components/container';
import { LanguageSwitcher } from '@/features/layout/components/language-switcher';
import { ThemeToggle } from '@/features/layout/components/theme-toggle';
import { LAYOUT_HOME_ROUTE } from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

function LandingHeader() {
  return (
    <BaseSurface asChild grainy rounded="none">
      <header className="sticky top-0 z-50 w-full px-4 py-3 bg-card/10 backdrop-blur-sm border-b border-primary/10 flex justify-center h-16 [box-shadow:0_4px_8px_-2px_oklch(0_0_0/0.12)] dark:[box-shadow:0_8px_16px_-4px_oklch(0_0_0/0.5)]">
        <ContainerInner className="flex items-center gap-2 justify-between">
          <Link href={LAYOUT_HOME_ROUTE}>
            <Brand />
          </Link>
          <div className='flex gap-2 relative z-50'>
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </ContainerInner>
      </header>
    </BaseSurface>
  );
}

export { LandingHeader };