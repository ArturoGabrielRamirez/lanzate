'use client';

/**
 * SubscriptionUpgradeButton Component
 *
 * Reusable button component for upgrading subscription plans.
 * Calls the createSubscriptionCheckoutAction and redirects user to MercadoPago.
 *
 * Features:
 * - Loading state while creating checkout
 * - Disabled when current plan >= target plan
 * - Toast notifications for feedback
 * - Redirects to MercadoPago checkout on success
 *
 * @example
 * ```tsx
 * <SubscriptionUpgradeButton
 *   currentPlan="FREE"
 *   targetPlan="PRO"
 *   variant="default"
 * />
 * ```
 */

import { Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

import { createSubscriptionCheckoutAction } from '@/features/billing/actions/create-subscription-checkout.action';
import {
  BILLING_CHECKOUT_TOAST_ID,
  BILLING_CHECKOUT_UI_MESSAGES,
} from '@/features/billing/constants/messages';
import type { SubscriptionUpgradeButtonProps } from '@/features/billing/types/components';
import { Button } from "@/features/global/components/button/button";
import { Spinner } from '@/features/global/components/spinner/spinner';
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { cn } from '@/features/shadcn/utils/cn';
import { getPlanDisplayName, canUpgradeTo } from '@/features/subscriptions/config';

export function SubscriptionUpgradeButton({
  currentPlan,
  targetPlan,
  variant = 'default',
  size = 'default',
  className,
  fullWidth = false,
}: SubscriptionUpgradeButtonProps) {
  const router = useRouter();
  const t = useTranslations();
  const [isLoading, setIsLoading] = useState(false);

  // Disable if current plan is equal or higher than target
  const isDisabled = !canUpgradeTo(currentPlan, targetPlan);

  const handleUpgrade = async () => {
    if (isDisabled || isLoading) return;

    setIsLoading(true);
    toast.loading(t(BILLING_CHECKOUT_UI_MESSAGES.LOADING), { id: BILLING_CHECKOUT_TOAST_ID });

    try {
      const result = await createSubscriptionCheckoutAction(targetPlan);

      if (result.hasError || !result.payload) {
        toast.error(
          translateMessageKey(
            result.message,
            t,
            t(BILLING_CHECKOUT_UI_MESSAGES.CHECKOUT_ERROR),
            result.messageValues
          ),
          { id: BILLING_CHECKOUT_TOAST_ID }
        );
        return;
      }

      toast.success(t(BILLING_CHECKOUT_UI_MESSAGES.SUCCESS), { id: BILLING_CHECKOUT_TOAST_ID });

      // Redirect to MercadoPago checkout
      router.push(result.payload);
    } catch (error) {
      console.error('Error creating checkout:', error);
      toast.error(t(BILLING_CHECKOUT_UI_MESSAGES.CONNECTION_ERROR), { id: BILLING_CHECKOUT_TOAST_ID });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      disabled={isDisabled || isLoading}
      onClick={handleUpgrade}
      className={cn(fullWidth && 'w-full', className)}
    >
      {isLoading ? (
        <>
          <Spinner size="sm" className="mr-2" />
          {t(BILLING_CHECKOUT_UI_MESSAGES.BUTTON_LOADING)}
        </>
      ) : (
        <>
          <Sparkles className="mr-2 h-4 w-4" />
          {t('billing.checkout.upgradeLabel', { plan: t(getPlanDisplayName(targetPlan)) })}
        </>
      )}
    </Button>
  );
}
