'use client';

import { CreditCard } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { SubscriptionStatusCardProps } from '@/features/billing/types/components';
import { getStatusBadgeVariant } from '@/features/billing/utils/subscription-status-card.utils';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Link } from '@/i18n/navigation';

const STATUS_TRANSLATION_KEYS: Record<string, string> = {
  AUTHORIZED: 'authorized',
  PENDING: 'pending',
  CANCELLED: 'cancelled',
  PAUSED: 'paused',
};

export function MembershipSummaryCard({ subscriptionStatus, className }: SubscriptionStatusCardProps) {
  const tCard = useTranslations('billing.card');
  const tStatus = useTranslations('billing.subscriptionStatus');

  const { planType, status } = subscriptionStatus;
  const statusLabel = STATUS_TRANSLATION_KEYS[status] ? tStatus(STATUS_TRANSLATION_KEYS[status]) : status;

  return (
    <BaseCard variant="default" rounded="md" size="lg" divided className={className}>
      <BaseCardHeader
        icon={<CreditCard className="size-5" />}
        title={tCard('title')}
      />
      <BaseCardContent>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{tCard('planLabel')}</span>
            <Badge variant="default">{planType}</Badge>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{tCard('statusLabel')}</span>
            <Badge variant={getStatusBadgeVariant(status)}>
              {statusLabel}
            </Badge>
          </div>
        </div>
      </BaseCardContent>

      <BaseCardFooter align="end">
        <Link href="/profile/billing/my-plan">
          <Button variant="link" size="sm" className="pr-0">
            {tCard('viewPlanLink')}
          </Button>
        </Link>
      </BaseCardFooter>
    </BaseCard>
  );
}
