'use client';

import { Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { NumberStepper } from '@/features/global/components/number-stepper/number-stepper';
import { updateStoreReservationDeadlinesAction } from '@/features/stores/actions/update-store-reservation-deadlines.action';
import {
    RESERVATION_HOURS_OTHER_RANGE,
    RESERVATION_MINUTES_MP_RANGE,
} from '@/features/stores/constants/reservation-deadlines.constants';
import type { ReservationDeadlinesCardProps } from '@/features/stores/types/components';

/**
 * "Plazo de reserva" (block 3): how long an unpaid online order holds its
 * stock before it's cancelled — minutes for Mercado Pago (the same as its
 * payment link), hours for the rest. New orders use the saved values.
 */
export function ReservationDeadlinesCard({ storeId, checkoutSettings }: ReservationDeadlinesCardProps) {
    const t = useTranslations('store.settings.payments.reservationDeadlines');
    const [isPending, startTransition] = useTransition();

    const [saved, setSaved] = useState({
        minutes: checkoutSettings.reservationMinutesMercadoPago,
        hours: checkoutSettings.reservationHoursOther,
    });
    const [minutes, setMinutes] = useState(String(saved.minutes));
    const [hours, setHours] = useState(String(saved.hours));

    const minutesValue = parseInt(minutes, 10);
    const hoursValue = parseInt(hours, 10);
    const valid =
        Number.isFinite(minutesValue) &&
        minutesValue >= RESERVATION_MINUTES_MP_RANGE.min &&
        minutesValue <= RESERVATION_MINUTES_MP_RANGE.max &&
        Number.isFinite(hoursValue) &&
        hoursValue >= RESERVATION_HOURS_OTHER_RANGE.min &&
        hoursValue <= RESERVATION_HOURS_OTHER_RANGE.max;
    const isDirty = minutesValue !== saved.minutes || hoursValue !== saved.hours;

    function handleSave() {
        startTransition(async () => {
            const result = await updateStoreReservationDeadlinesAction({
                storeId,
                reservationMinutesMercadoPago: minutesValue,
                reservationHoursOther: hoursValue,
            });
            if (result.hasError) {
                toast.error(t('saveError'));
            } else {
                setSaved({ minutes: minutesValue, hours: hoursValue });
                toast.success(t('saveSuccess'));
            }
        });
    }

    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={t('title')}
                description={t('description')}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <Clock className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-sm font-medium">{t('mercadoPago.label')}</span>
                        <span className="text-xs text-muted-foreground">{t('mercadoPago.description')}</span>
                    </div>
                    <NumberStepper
                        value={minutes}
                        onValueChange={setMinutes}
                        min={RESERVATION_MINUTES_MP_RANGE.min}
                        max={RESERVATION_MINUTES_MP_RANGE.max}
                        aria-label={t('mercadoPago.label')}
                        decrementLabel={t('decrease')}
                        incrementLabel={t('increase')}
                    />
                </div>
                <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-sm font-medium">{t('other.label')}</span>
                        <span className="text-xs text-muted-foreground">{t('other.description')}</span>
                    </div>
                    <NumberStepper
                        value={hours}
                        onValueChange={setHours}
                        min={RESERVATION_HOURS_OTHER_RANGE.min}
                        max={RESERVATION_HOURS_OTHER_RANGE.max}
                        aria-label={t('other.label')}
                        decrementLabel={t('decrease')}
                        incrementLabel={t('increase')}
                    />
                </div>

                {isDirty && (
                    <div className="flex justify-end pt-4 border-t">
                        <Button size="sm" onClick={handleSave} isLoading={isPending} disabled={!valid} data-settings-save>
                            {t('save')}
                        </Button>
                    </div>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}
