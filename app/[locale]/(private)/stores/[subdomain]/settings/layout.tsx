import { SettingsNextLink } from '@/features/stores/components/settings/settings-next-link';

import type { ReactNode } from 'react';

interface StoreSettingsLayoutProps {
  children: ReactNode;
  params: Promise<{ subdomain: string }>;
}

/** Frame shared by every settings screen: the screen itself, then the "Siguiente: …" link. */
export default async function StoreSettingsLayout({ children, params }: StoreSettingsLayoutProps) {
  const { subdomain } = await params;

  return (
    <div className="flex flex-col gap-6">
      {children}
      <SettingsNextLink subdomain={subdomain} />
    </div>
  );
}
