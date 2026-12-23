'use client';

/**
 * Dashboard Quick Tips Component
 *
 * Purely decorative row of onboarding hints (list products, track orders,
 * get paid). No interactive behavior beyond the Item hover affordance.
 */

import { CreditCard, Package, ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import {
  itemDescriptionVariants,
  itemIconContainerVariants,
  itemLabelVariants,
} from '@/features/global/components/item/item-variants';
import { cn } from '@/features/shadcn/utils/cn';

const QUICK_TIPS = [
  { key: 'listProducts', icon: Package },
  { key: 'trackOrders', icon: ShoppingCart },
  { key: 'getPaid', icon: CreditCard },
] as const;

export function DashboardQuickTips() {
  const t = useTranslations('dashboard.quickTips');

  return (
    <div className="relative left-1/2 w-screen -mx-[50vw] border-t border-border bg-card/95 backdrop-blur-sm hidden md:block">
      <div className="container mx-auto grid grid-cols-1 gap-4 px-4 pt-6 pb-6 sm:grid-cols-3 border-l border-r border-border">
        {QUICK_TIPS.map(({ key, icon: Icon }) => (
          <Item
            key={key}
            layout="vertical"
            variant="outline"
            padding="sm"
            rounded="none"
            /* grainy */
            hover="default"
            className="group items-start text-left opacity-50 transition-all hover:opacity-100 hover:scale-[1.025] hover:-translate-y-1 hover:shadow"
          >
            <div
              className={cn(
                itemIconContainerVariants({ iconVariant: 'outline', rounded: 'none' }),
                'transition-colors group-hover:border-primary/30 group-hover:bg-primary/10 group-hover:text-primary',
              )}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className={itemLabelVariants({ size: 'md' })}>
                {t(`${key}.title`)}
              </span>
              <span className={itemDescriptionVariants({ size: 'md' })}>
                {t(`${key}.description`)}
              </span>
            </div>
          </Item>
        ))}
      </div>
    </div>
  );
}
