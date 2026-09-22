/**
 * Deletion Status Page
 *
 * Public route — no authentication required.
 * Accessible to users who may no longer be able to log in (account anonymized).
 *
 * Facebook's data-deletion callback returns a URL pointing here with a
 * `?id=<confirmation_code>` query parameter. This page queries the
 * UserDeletionLog table to determine whether the deletion is still pending
 * or has been executed, then renders the appropriate status.
 *
 * URL: /[locale]/deletion-status?id=<confirmation_code>
 */

import { CheckCircle, Clock, HelpCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Container } from '@/features/global/components/container';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { getDeletionStateByCodeData } from '@/features/profile/data/get-deletion-state-by-code.data';
import type { DeletionStatusPageProps } from '@/features/profile/types/deletion.types';

import type { Metadata } from 'next';

// ── Metadata ──────────────────────────────────────────────────────────────────

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('profile.deletionStatus.meta');
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function DeletionStatusPage({ searchParams }: DeletionStatusPageProps) {
  const { id } = await searchParams;
  const t = await getTranslations('profile.deletionStatus');

  const state = id ? await getDeletionStateByCodeData(id) : 'not-found';

  return (
    <div className="w-full self-stretch flex items-center justify-center">
      <Container as="section" innerClassName="py-12 flex flex-col items-center text-center max-w-lg">
        {state === 'completed' && (
          <div className="flex flex-col items-center gap-6">
            <CheckCircle className="h-16 w-16 text-green-500" aria-hidden="true" />
            <Title size="md">{t('completed.title')}</Title>
            <Typography variant="p" className="text-muted-foreground">
              {t('completed.body1')}
            </Typography>
            <Typography variant="p" className="text-muted-foreground">
              {t('completed.body2')}
            </Typography>
          </div>
        )}
        {state === 'pending' && (
          <div className="flex flex-col items-center gap-6">
            <Clock className="h-16 w-16 text-yellow-500" aria-hidden="true" />
            <Title size="md">{t('pending.title')}</Title>
            <Typography variant="p" className="text-muted-foreground">
              {t('pending.body1')}
            </Typography>
            <Typography variant="p" className="text-muted-foreground">
              {t('pending.body2')}
            </Typography>
          </div>
        )}
        {state === 'not-found' && (
          <div className="flex flex-col items-center gap-6">
            <HelpCircle className="h-16 w-16 text-muted-foreground" aria-hidden="true" />
            <Title size="md">{t('notFound.title')}</Title>
            <Typography variant="p" className="text-muted-foreground">
              {t('notFound.body1')}
            </Typography>
            <Typography variant="p" className="text-muted-foreground">
              {t('notFound.body2')}
            </Typography>
          </div>
        )}
      </Container>
    </div>
  );
}
