'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { NumberStepper } from '@/features/global/components/number-stepper/number-stepper';
import { SettingsSection } from '@/features/global/components/settings-section';
import { Text } from '@/features/global/components/typography/text/text';
import { updateStoreReservationDeadlinesAction } from '@/features/stores/actions/update-store-reservation-deadlines.action';
import {
    RESERVATION_HOURS_OTHER_RANGE,
    RESERVATION_MINUTES_MP_RANGE,
} from '@/features/stores/constants/reservation-deadlines.constants';
import { STORE_SETTINGS_ANCHORS } from '@/features/stores/constants/settings-navigation.constants';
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
        <SettingsSection id={STORE_SETTINGS_ANCHORS.RESERVATION_DEADLINES}
            tag={t('tag')}
            title={t('title')}
            description={t('description')}
            status={isDirty ? <Badge variant="warning">{t('unsaved')}</Badge> : undefined}
            footer={
                isDirty ? (
                    <div className="flex justify-end p-3">
                        <Button size="sm" onClick={handleSave} isLoading={isPending} disabled={!valid} data-settings-save>
                            {t('save')}
                        </Button>
                    </div>
                ) : undefined
            }
        >
                <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5 min-w-0">
                        <Text size="sm" tone="inherit" weight="medium">{t('mercadoPago.label')}</Text>
                        <Text size="caption">{t('mercadoPago.description')}</Text>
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
                        <Text size="sm" tone="inherit" weight="medium">{t('other.label')}</Text>
                        <Text size="caption">{t('other.description')}</Text>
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
        </SettingsSection>
    );
}
