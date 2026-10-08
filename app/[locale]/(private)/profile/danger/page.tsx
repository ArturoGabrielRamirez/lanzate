/**
 * Danger Zone Page
 *
 * Server component at /profile/danger.
 * Auth guard is provided by the private layout — no explicit guard needed here.
 *
 * Renders DangerZoneContainer which handles all client-side deletion logic:
 *  - Fetch and display current deletion status
 *  - Request account deletion (password or OTP flow)
 *  - Cancel pending deletion
 *  - Real-time countdown
 */

import { getTranslations } from 'next-intl/server';

import { DangerZoneContainer } from '@/features/profile/components/danger-zone-container';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('profile.dangerZone');
  return {
    title: t('title'),
  };
}

export default async function DangerZonePage() {
  return <DangerZoneContainer />;
}
