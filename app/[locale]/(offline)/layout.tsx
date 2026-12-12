import type { LocaleLayoutProps } from '@/features/layout/types';

/**
 * Offline Layout
 *
 * Frame of the "no connection" screen. No session is required (the screen can show up for a person whose session
 * is gone) and nothing here calls the server: the service worker serves this HTML saved, with no network.
 */
export default function OfflineLayout({ children }: LocaleLayoutProps) {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
