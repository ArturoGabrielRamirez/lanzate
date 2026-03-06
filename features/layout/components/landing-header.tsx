
import { Brand } from '@/features/global/components/brand/brand';
import { ContainerInner } from '@/features/global/components/container';
import { LanguageSwitcher } from '@/features/layout/components/language-switcher';
import { ThemeToggle } from '@/features/layout/components/theme-toggle';
import { LAYOUT_HOME_ROUTE } from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

function LandingHeader() {
  return (
    <header className="sticky top-0 z-50 w-full px-4 py-3 bg-background/90 backdrop-blur-sm border-b border-primary/10 flex justify-center h-16">
      <ContainerInner className="flex items-center gap-2 justify-between">
        <Link href={LAYOUT_HOME_ROUTE}>
          <Brand/>
        </Link>
        <div className='flex gap-2'>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </ContainerInner>
    </header>
  );
}

export { LandingHeader };