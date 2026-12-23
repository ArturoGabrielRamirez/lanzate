'use client';

/**
 * UserProfileNotFound Component
 *
 * Rendered by the not-found.tsx route file when Next.js calls notFound() for a username that does not
 * exist (or is not available). The shared NotFoundState, with this page's own texts, inside the same
 * bordered frame as the profile.
 */

import { useTranslations } from 'next-intl';

import { NotFoundState } from '@/features/global/components/not-found-state/not-found-state';

export function UserProfileNotFound() {
  const t = useTranslations('userProfile.notFound');

  return (
    <div className="container mx-auto flex flex-1 border-x border-border bg-card">
      <NotFoundState title={t('title')} description={t('description')} />
    </div>
  );
}
