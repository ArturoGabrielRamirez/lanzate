import { Suspense } from 'react';

import { SecurityPageContent } from '@/features/auth/components';

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('profile.sidebar')
  const t = await getTranslations('profile.comingSoon')
  return {
    title: tTitle('security'),
    description: t('description'),
  }
}

export default async function ProfileSecurityPage() {
  return (
    <Suspense>
      <SecurityPageContent />
    </Suspense>
    )
}