import type { AppLayoutProps } from '@/features/layout/types'
import { ThemeProvider } from '@/features/layout/components/theme-provider';

export default function RootLayout({ children }: AppLayoutProps) {
  return (
    <ThemeProvider>
      {children}
    </ThemeProvider>
  );
}
