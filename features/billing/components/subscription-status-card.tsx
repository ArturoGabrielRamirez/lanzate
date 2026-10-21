'use client';

/**
 * SubscriptionStatusCard Component
 *
 * Compact card component displaying subscription status information
 * for integration into the membership tab.
 *
 * Features displayed:
 * - Plan type badge (FREE, PRO, ENTERPRISE)
 * - Subscription status (PENDING, AUTHORIZED, PAUSED, CANCELLED)
 * - Next billing date (formatted for Argentine locale)
 * - MercadoPago subscription ID (for reference)
 * - Upgrade buttons (when applicable)
 * - Link to billing history page
 */

import { CreditCard } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { SubscriptionUpgradeButton } from '@/features/billing/components/subscription-upgrade-button';
import type { SubscriptionStatusCardProps } from '@/features/billing/types/components';
import { formatDateForArgentina, getStatusBadgeVariant } from '@/features/billing/utils/subscription-status-card.utils';
import { Badge } from '@/features/global/components/badge/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/features/shadcn/components/ui/card';
import { isFreePlan, isEnterprisePlan } from '@/features/subscriptions/config';
import { Link } from '@/i18n/navigation';

const STATUS_TRANSLATION_KEYS: Record<string, string> = {
  AUTHORIZED: 'authorized',
  PENDING: 'pending',
  CANCELLED: 'cancelled',
  PAUSED: 'paused',
};

export function SubscriptionStatusCard({
  subscriptionStatus,
  className
}: SubscriptionStatusCardProps) {
  const tCard = useTranslations('billing.card');
  const tStatus = useTranslations('billing.subscriptionStatus');
  const locale = useLocale();
  const intlLocale = locale === "es" ? "es-AR" : "en-US";

  const { planType, status, nextBillingDate, mercadopagoId } = subscriptionStatus;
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
          {/* Plan Type Badge */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{tCard('planLabel')}</span>
            <Badge variant="default">{planType}</Badge>
          </div>

          {/* Status Badge */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{tCard('statusLabel')}</span>
            <Badge variant={getStatusBadgeVariant(status)}>
              {statusLabel}
            </Badge>
          </div>

          {/* Next Billing Date */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{tCard('nextBillingLabel')}</span>
            <span className="text-sm font-medium">
              {formatDateForArgentina(nextBillingDate, tCard('notAvailable'), intlLocale)}
            </span>
          </div>

          {/* MercadoPago ID */}
          {mercadopagoId && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{tCard('mercadopagoIdLabel')}</span>
              <span className="text-xs font-mono text-muted-foreground">
                {mercadopagoId}
              </span>
            </div>
          )}

          {/* Upgrade Buttons */}
          {!isEnterprisePlan(planType) && (
            <div className="pt-3 border-t space-y-2">
              <p className="text-sm font-medium text-foreground">{tCard('upgradeSectionTitle')}</p>
              <div className="grid grid-cols-2 gap-2 sm:flex-row">
                {isFreePlan(planType) && (
                  <SubscriptionUpgradeButton
                    currentPlan={planType}
                    targetPlan="PRO"
                    variant="default"
                    size="sm"
                    fullWidth
                  />
                )}
                <SubscriptionUpgradeButton
                  currentPlan={planType}
                  targetPlan="ENTERPRISE"
                  variant={isFreePlan(planType) ? 'outline' : 'default'}
                  size="sm"
                  fullWidth
                />
              </div>
            </div>
          )}

          {/* Billing History Link */}
          <div className="pt-3 border-t">
            <Link
              href="/profile/billing"
              className="text-sm text-primary hover:underline"
            >
              {tCard('viewHistoryLink')}
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
