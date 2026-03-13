'use client';

import { CreditCard } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { SubscriptionStatusCardProps } from '@/features/billing/types/components';
import { getStatusBadgeVariant } from '@/features/billing/utils/subscription-status-card.utils';
import { Badge } from '@/features/shadcn/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/features/shadcn/components/ui/card';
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
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <CreditCard className="size-5" />
          {tCard('title')}
        </CardTitle>
      </CardHeader>
      <CardContent>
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

          <div className="pt-3 border-t">
            <Link
              href="/profile/billing/my-plan"
              className="text-sm text-primary hover:underline"
            >
              {tCard('viewPlanLink')}
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
