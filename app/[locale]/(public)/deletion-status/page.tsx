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

import { CheckCircle2, Clock, HelpCircle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Item } from '@/features/global/components/item/item';
import { StatusPageShell } from '@/features/landing/components/industrial/status-page-shell';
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

  const content = {
    completed: {
      icon: <CheckCircle2 className="h-5 w-5" aria-hidden="true" />,
      iconVariant: 'success' as const,
      title: t('completed.title'),
      body1: t('completed.body1'),
      body2: t('completed.body2'),
    },
    pending: {
      icon: <Clock className="h-5 w-5" aria-hidden="true" />,
      iconVariant: 'warning' as const,
      title: t('pending.title'),
      body1: t('pending.body1'),
      body2: t('pending.body2'),
    },
    'not-found': {
      icon: <HelpCircle className="h-5 w-5" aria-hidden="true" />,
      iconVariant: 'muted' as const,
      title: t('notFound.title'),
      body1: t('notFound.body1'),
      body2: t('notFound.body2'),
    },
  }[state];

  const pageTitle = t('meta.title');

  return (
    <StatusPageShell tag={`LANZATE — ${pageTitle.toUpperCase()}`} eyebrow={`01 / ${pageTitle}`} className="max-w-xl">
      <Item
        className="flex w-full flex-col gap-2 rounded-none py-6 shadow-none"
        variant="default"
        layout="vertical"
        size="lg"
        icon={content.icon}
        iconVariant={content.iconVariant}
        iconRounded="full"
        label={content.title}
        description={
          <>
            {content.body1}
            <span className="block pt-1 text-muted-foreground/80">{content.body2}</span>
          </>
        }
      />
    </StatusPageShell>
  );
}
