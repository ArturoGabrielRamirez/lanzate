'use client';

/**
 * SaleEventProductTargetRow Component
 *
 * One picked product in the campaign form. Products with more than one variant
 * choose between "All variants" (whole product — variants created later join
 * the campaign) and "Pick variants" (only the ticked ones), point 10.
 * Long variant lists get a text filter.
 */

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { InputField } from '@/features/global/components/form/input-field';
import { SelectableChip } from '@/features/global/components/selectable-chip/selectable-chip';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { formatNumber } from '@/features/global/utils/format-currency';
import { SALE_EVENT_VARIANT_FILTER_THRESHOLD } from '@/features/sale-events/constants/sale-event.constants';
import type { SaleEventProductTargetRowProps } from '@/features/sale-events/types';
import { Checkbox } from '@/features/shadcn/components/ui/checkbox';
import { Label } from '@/features/shadcn/components/ui/label';

export function SaleEventProductTargetRow({ product, onRemove, onChange }: SaleEventProductTargetRowProps) {
  const t = useTranslations('store.saleEvents.form');
  const [filter, setFilter] = useState('');

  const hasVariants = product.variants.length > 1;
  const isPicking = hasVariants && product.mode === 'some';
  const normalizedFilter = filter.trim().toLowerCase();
  const visibleVariants = normalizedFilter
    ? product.variants.filter((variant) => variant.label.toLowerCase().includes(normalizedFilter))
    : product.variants;

  function toggleVariant(variantId: string) {
    const selected = product.selectedVariantIds.includes(variantId)
      ? product.selectedVariantIds.filter((id) => id !== variantId)
      : [...product.selectedVariantIds, variantId];
    onChange({ ...product, selectedVariantIds: selected });
  }

  return (
    <div className="rounded px-2 py-1 space-y-2 hover:bg-muted/60">
      <Label className="flex cursor-pointer items-center gap-2 text-sm">
        <Checkbox checked onCheckedChange={onRemove} />
        <span className="flex-1">{product.name}</span>
        {product.price !== undefined && (
          <span className="text-xs text-muted-foreground">${formatNumber(product.price)}</span>
        )}
      </Label>

      {hasVariants && (
        <div className="space-y-2 pl-6">
          <ToggleGroup
            size="sm"
            aria-label={t('variantsModeLabel')}
            options={[
              { value: 'all', label: t('variantsAll') },
              { value: 'some', label: t('variantsSome') },
            ]}
            value={product.mode}
            onValueChange={(mode) => onChange({ ...product, mode })}
          />

          {isPicking && (
            <div className="space-y-2">
              {product.variants.length > SALE_EVENT_VARIANT_FILTER_THRESHOLD && (
                <InputField
                  label={t('variantsFilterPlaceholder')}
                  hideLabel
                  value={filter}
                  onChange={(e) => setFilter(e.currentTarget.value)}
                  placeholder={t('variantsFilterPlaceholder')}
                  inputMode="search"
                />
              )}
              <div className="flex flex-wrap gap-1.5">
                {visibleVariants.map((variant) => (
                  <SelectableChip
                    key={variant.id}
                    selected={product.selectedVariantIds.includes(variant.id)}
                    onClick={() => toggleVariant(variant.id)}
                    title={`$${formatNumber(variant.price)}`}
                  >
                    {variant.label}
                  </SelectableChip>
                ))}
              </div>
              {product.selectedVariantIds.length === 0 && (
                <p className="text-xs text-destructive">{t('variantsRequired')}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
