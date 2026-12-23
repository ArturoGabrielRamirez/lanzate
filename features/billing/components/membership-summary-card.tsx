'use client';

import { CalendarClock, CreditCard, Receipt, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SUBSCRIPTION_STATUS_TRANSLATION_KEYS } from '@/features/billing/constants/payment-status.constants';
import type { SubscriptionStatusCardProps } from '@/features/billing/types/components';
import { getStatusBadgeVariant } from '@/features/billing/utils/subscription-status-card.utils';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { Money } from '@/features/global/components/money/money';
import { SettingsSection } from '@/features/global/components/settings-section';
import { Text } from '@/features/global/components/typography/text/text';
import { formatDisplayDate } from '@/features/global/utils';
import { Link } from '@/i18n/navigation';

/**
 * Plan summary of the account: one row per fact (plan, status, next billing, last payment)
 * on the same industrial settings frame as the profile cards above it.
 */
export function MembershipSummaryCard({ subscriptionStatus }: SubscriptionStatusCardProps) {
  const tCard = useTranslations('billing.card');
  const tStatus = useTranslations('billing.subscriptionStatus');

  const { planType, status, nextBillingDate, lastPayment } = subscriptionStatus;
  const statusLabel = SUBSCRIPTION_STATUS_TRANSLATION_KEYS[status] ? tStatus(SUBSCRIPTION_STATUS_TRANSLATION_KEYS[status]) : status;

  return (
    <SettingsSection
      tag={tCard('tag')}
      title={tCard('heading')}
      description={tCard('description')}
      action={
        <Button asChild variant="outline" size="xs">
          <Link href="/profile/billing/my-plan">{tCard('viewPlanLink')}</Link>
        </Button>
      }
    >
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<CreditCard />}
        iconVariant="primary"
        iconSize="xs"
        iconRounded="control"
        label={tCard('plan')}
        suffix={<Badge variant="default">{planType}</Badge>}
      />
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<ShieldCheck />}
        iconVariant="primary"
        iconSize="xs"
        iconRounded="control"
        label={tCard('status')}
        suffix={<Badge variant={getStatusBadgeVariant(status)}>{statusLabel}</Badge>}
      />
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<CalendarClock />}
        iconVariant="primary"
        iconSize="xs"
        iconRounded="control"
        label={tCard('nextBilling')}
        suffix={
          nextBillingDate ? (
            <Text size="sm" mono tabular weight="normal">{formatDisplayDate(nextBillingDate)}</Text>
          ) : (
            <Text size="xs">{tCard('nextBillingNone')}</Text>
          )
        }
      />
      <Item
        variant="ghost"
        rounded="none"
        padding="none"
        size="sm"
        icon={<Receipt />}
        iconVariant="primary"
        iconSize="xs"
        iconRounded="control"
        label={tCard('lastPayment')}
        description={lastPayment?.paidAt ? formatDisplayDate(lastPayment.paidAt) : undefined}
        suffix={
          lastPayment ? <Money amount={lastPayment.amount} /> : <Text size="xs">{tCard('lastPaymentNone')}</Text>
        }
      />
    </SettingsSection>
  );
}
