'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form';
import { NumberField } from '@/features/global/components/form/number-field';
import { Text } from '@/features/global/components/typography/text/text';
import { EXPIRY_ACTIVATION_BATCH_CODE_MAX_LENGTH } from '@/features/product-expiry/constants/expiry-activation.constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import type { ExpiryActivationGapCardProps } from '@/features/product-expiry/types';
import { describeGapTarget } from '@/features/product-expiry/utils/describe-gap-target';

/**
 * One variant × branch with stock without a lot: the lots it is split into (quantity, expiry date, code)
 * and the counter "asignadas X de Y". The lots of a card have to add up to Y exactly; the code is the
 * automatic LOT-YYYY-MM-DD until the person types another one.
 */
export function ExpiryActivationGapCard({
  state,
  today,
  disabled,
  canSplit,
  onChangeQuantity,
  onChangeDate,
  onChangeCode,
  onSplit,
  onRemove,
}: ExpiryActivationGapCardProps) {
  const t = useTranslations('store.productExpiry.activation');
  const tGlobal = useTranslations();
  const { gap, expected, assigned, lots, isComplete } = state;
  const difference = expected - assigned;

  const statusText = isComplete
    ? t('complete')
    : difference > 0
      ? t('unassigned', { count: difference })
      : difference < 0
        ? t('exceeded', { count: -difference })
        : t('lotsIncomplete');

  return (
    <BaseCard padding="none" rounded="md" data-testid="expiry-activation-gap-card">
      <BaseCardHeader
        title={describeGapTarget(gap)}
        description={
          <Text size="xs" aria-live="polite" tone={isComplete ? 'success' : 'warning'} tabular flush>
            {t('assigned', { assigned, total: expected })} · {statusText}
          </Text>
        }
        action={<Badge variant="warning">{t('pendingUnits', { count: expected })}</Badge>}
      />
      <BaseCardContent className="flex flex-col gap-4">
        {lots.map((lot) => (
          <div key={lot.id} className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[7rem_1fr_1fr_auto]">
            <NumberField
              showStepper
              label={t('quantityLabel')}
              value={lot.quantity}
              controlledOnChange={(value) => onChangeQuantity(lot.id, value)}
              min={1}
              max={expected}
              step={1}
              allowDecimals={false}
              disabled={disabled}
            />
            <InputField
              label={t('expiryDateLabel')}
              placeholder=""
              type="date"
              min={today}
              value={lot.expiryDate}
              onChange={(event) => onChangeDate(lot.id, event.target.value)}
              errorMessage={
                lot.expiryDate !== '' && lot.expiryDate < today
                  ? tGlobal(PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOT_DATE_IN_PAST)
                  : undefined
              }
              disabled={disabled}
            />
            <InputField
              label={t('batchCodeLabel')}
              placeholder={t('batchCodePlaceholder')}
              type="text"
              maxLength={EXPIRY_ACTIVATION_BATCH_CODE_MAX_LENGTH}
              value={lot.batchCode}
              onChange={(event) => onChangeCode(lot.id, event.target.value)}
              disabled={disabled}
            />
            {lots.length > 1 && (
              <Button
                type="button"
                variant="outline"
                size="icon-xs"
                aria-label={`${t('removeLot')} · ${describeGapTarget(gap)}`}
                tooltip={t('removeLot')}
                disabled={disabled}
                onClick={() => onRemove(lot.id)}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        ))}
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            startIcon={<Plus />}
            disabled={disabled || !canSplit}
            onClick={onSplit}
          >
            {t('splitLot')}
          </Button>
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
