'use client';

import { Info } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ActionButton } from '@/features/global/components/button/action-button';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { ExpiryActivationBlockedStep } from '@/features/product-expiry/components/expiry-activation-blocked-step';
import { ExpiryActivationGapCard } from '@/features/product-expiry/components/expiry-activation-gap-card';
import { ExpiryActivationOrdersStep } from '@/features/product-expiry/components/expiry-activation-orders-step';
import { useExpiryActivationForm } from '@/features/product-expiry/hooks/use-expiry-activation-form';
import type { ExpiryActivationWizardProps } from '@/features/product-expiry/types';
import { activationGapKey } from '@/features/product-expiry/utils/expiry-activation-drafts';

/**
 * Wizard to turn expiry tracking on for a product that has stock: an optional notice about the open
 * orders, then one card per variant × branch to load the initial lots (they have to add up to the stock
 * without a lot, with dates from today on). With stock that can't be declared here (or too many gaps) it
 * only shows the notices. It is opened by useExpiryActivation, which decides when to show it (today from
 * the expiry toggle on the product detail).
 */
export function ExpiryActivationWizard(props: ExpiryActivationWizardProps) {
  const { open } = props;
  const t = useTranslations('store.productExpiry.activation');
  const form = useExpiryActivationForm(props);
  const { preview, step, isNoticeMode } = form;

  const showOrders = !isNoticeMode && step === 'orders' && preview.openOrders !== null;
  const title = isNoticeMode ? t('blockedTitle') : showOrders ? t('ordersTitle') : t('title');
  const description = isNoticeMode ? t('blockedDescription') : showOrders ? t('ordersIntro') : t('description');

  return (
    <Dialog open={open} onOpenChange={form.requestOpenChange} responsive="drawer-mobile">
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="flex flex-col gap-4 pb-2">
            {isNoticeMode && (
              <ExpiryActivationBlockedStep blockingGaps={preview.blockingGaps} tooManyGaps={preview.tooManyGaps} />
            )}

            {!isNoticeMode && form.hasOrdersStep && (
              <Text size="eyebrow" flush>
                {showOrders ? t('stepOrders') : t('stepLots')}
              </Text>
            )}

            {showOrders && preview.openOrders && <ExpiryActivationOrdersStep openOrders={preview.openOrders} />}

            {!isNoticeMode && !showOrders && (
              <>
                {form.gapChanged && (
                  <Item
                    rounded="none"
                    iconRounded="none"
                    padding="sm"
                    variant="info"
                    icon={<Info />}
                    iconVariant="info"
                    role="status"
                    description={t('gapChangedNotice')}
                    descriptionClassName="whitespace-normal overflow-visible"
                  />
                )}

                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]">
                  <InputField
                    label={t('sameDateForAll')}
                    placeholder=""
                    type="date"
                    min={preview.today}
                    value={form.sameDate}
                    onChange={(event) => form.setSameDate(event.target.value)}
                    errorMessage={form.sameDate !== '' && form.sameDate < preview.today ? t('sameDatePast') : undefined}
                    disabled={form.isPending}
                  />
                  <Button type="button" variant="outline" size="field" disabled={!form.canApplySameDate} onClick={form.applySameDate}>
                    {t('applyDate')}
                  </Button>
                </div>

                {form.gapStates.map((state) => {
                  const key = activationGapKey(state.gap);
                  return (
                    <ExpiryActivationGapCard
                      key={key}
                      state={state}
                      today={preview.today}
                      disabled={form.isPending}
                      canSplit={form.canSplit(key)}
                      onChangeQuantity={(lotId, quantity) => form.changeQuantity(key, lotId, quantity)}
                      onChangeDate={(lotId, expiryDate) => form.changeDate(key, lotId, expiryDate)}
                      onChangeCode={(lotId, batchCode) => form.changeCode(key, lotId, batchCode)}
                      onSplit={() => form.splitLot(key)}
                      onRemove={(lotId) => form.removeLot(key, lotId)}
                    />
                  );
                })}
              </>
            )}
          </div>
        </DialogBody>

        <DialogFooter>
          {isNoticeMode ? (
            <ActionButton action="close" label={t('close')} />
          ) : showOrders ? (
            <>
              <CancelButton label={t('cancel')} data-footer-align="start" />
              <ActionButton action="next" label={t('ordersContinue')} onClick={form.goToLots} />
            </>
          ) : (
            <>
              <CancelButton label={t('cancel')} disabled={form.isPending} iconOnlyOnMobile={form.hasOrdersStep} data-footer-align="start" />
              {form.hasOrdersStep && (
                <ActionButton action="back" onClick={form.goToOrders} disabled={form.isPending} />
              )}
              <ActionButton
                action="confirm"
                label={t('confirm', { count: form.lotCount })}
                onClick={form.confirm}
                disabled={!form.canConfirm}
                isLoading={form.isPending}
              />
            </>
          )}
        </DialogFooter>

        <ConfirmDialog
          open={form.discardOpen}
          onOpenChange={form.setDiscardOpen}
          title={t('discardTitle')}
          description={t('discardDescription')}
          confirmLabel={t('discardConfirm')}
          cancelLabel={t('discardKeep')}
          variant="destructive"
          confirmAction="delete"
          onConfirm={form.discard}
        />
      </DialogContent>
    </Dialog>
  );
}
