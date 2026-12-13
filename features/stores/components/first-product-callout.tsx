'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { CreateProductForm } from '@/features/products/components/create-form/create-product-form';
import type { FirstProductCalloutProps } from '@/features/stores/types/components';
import { useRouter } from '@/i18n/navigation';

/**
 * Line of the Operations home for a store with no products: loading the first one is what is missing
 * to start selling. Same look as the lines of the branch setup checklist. No flag is saved: it goes
 * away by itself once the store has a product, and it cannot be dismissed.
 */
export function FirstProductCallout({ storeId, productCount }: FirstProductCalloutProps) {
  const t = useTranslations('onboarding.guides.firstProduct');
  const router = useRouter();

  if (productCount > 0) return null;

  return (
    <div className="mb-4">
      <Item
        layout="horizontal"
        size="sm"
        padding="sm"
        variant="info"
        rounded="none"
        iconRounded="none"
        icon={<Package />}
        iconVariant="info"
        iconSize="xl"
        label={t('title')}
        description={t('message')}
        suffix={
          <CreateProductForm
            storeId={storeId}
            isFirstProduct
            onCreated={() => router.refresh()}
            trigger={
              <Button size="xs" variant="default" startIcon={<Package />}>
                {t('cta')}
              </Button>
            }
          />
        }
      />
    </div>
  );
}
