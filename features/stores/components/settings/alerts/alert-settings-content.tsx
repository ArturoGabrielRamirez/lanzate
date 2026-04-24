'use client';

import { Bell, BellOff, Package, ShoppingCart, TrendingDown, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { Input } from '@/features/shadcn/components/ui/input';
import { Switch } from '@/features/shadcn/components/ui/switch';
import { updateStoreAlertSettingsAction } from '@/features/stores/actions/update-store-alert-settings.action';
import { EmailField } from '@/features/stores/components/settings/alerts/email-field';
import { ALERT_DAYS_OF_WEEK, ALERT_HOURS_OF_DAY } from '@/features/stores/constants/alert-settings.constants';
import type { AlertFormState } from '@/features/stores/types/alert-settings.types';
import type { AlertSettingsContentProps } from '@/features/stores/types/components';
import { isAlertFormDirty, parseEmail, toAlertFormState, toEmailValue } from '@/features/stores/utils/alert-settings.utils';

export function AlertSettingsContent({ storeId, settings }: AlertSettingsContentProps) {
    const t = useTranslations('store.settings.alerts');
    const [isPending, startTransition] = useTransition();
    const [form, setForm] = useState<AlertFormState>(toAlertFormState(settings));

    const isDirty = isAlertFormDirty(form, settings);

    function set<K extends keyof AlertFormState>(key: K, value: AlertFormState[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    function handleSave() {
        startTransition(async () => {
            const result = await updateStoreAlertSettingsAction({ storeId, ...form });
            if (result.hasError) {
                toast.error(t('saveError'));
            } else {
                toast.success(t('saveSuccess'));
            }
        });
    }

    return (
        <BaseCard variant="default" rounded="md" grainy divided>
            <BaseCardHeader
                title={t('title')}
                description={t('description')}
                icon={<Bell />}
                action={
                    isDirty ? (
                        <Button size="sm" onClick={handleSave} isLoading={isPending}>
                            {t('save')}
                        </Button>
                    ) : undefined
                }
            />
            <BaseCardContent className="flex flex-col gap-3">
                    <Item
                        variant="warning" rounded="md" padding="md" size="sm" grainy
                        icon={<Bell />} iconVariant="warning"
                        label={t('comingSoon')}
                    />
                    <Item
                        variant="ghost" rounded="md" padding="md" size="sm" grainy
                        icon={form.alertsEnabled ? <Bell /> : <BellOff />} iconVariant="primary"
                        label={t('master.label')}
                        description={t('master.description')}
                        suffix={<Switch checked={form.alertsEnabled} onCheckedChange={(v) => set('alertsEnabled', v)} disabled />}
                    />
                    <div className="flex flex-col gap-2">
                        <Item
                            variant="ghost" rounded="md" padding="md" size="sm" grainy
                            icon={<ShoppingCart />} iconVariant="primary"
                            label={t('newOrder.title')}
                            description={t('newOrder.toggleDesc')}
                            suffix={<Switch checked={form.newOrderEmailEnabled} onCheckedChange={(v) => set('newOrderEmailEnabled', v)} disabled />}
                        />
                        {form.newOrderEmailEnabled && form.alertsEnabled && (
                            <div className="px-3 pb-1 flex flex-col gap-3">
                                <EmailField
                                    label={t('emailField.label')}
                                    placeholder={t('emailField.placeholder')}
                                    value={toEmailValue(form.newOrderEmail)}
                                    onChange={(v) => set('newOrderEmail', parseEmail(v))}
                                    disabled={isPending}
                                />
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col gap-2">
                        <Item
                            variant="ghost" rounded="md" padding="md" size="sm" grainy
                            icon={<X />} iconVariant="primary"
                            label={t('orderCancelled.title')}
                            description={t('orderCancelled.toggleDesc')}
                            suffix={<Switch checked={form.orderCancelledEnabled} onCheckedChange={(v) => set('orderCancelledEnabled', v)} disabled />}
                        />
                        {form.orderCancelledEnabled && form.alertsEnabled && (
                            <div className="px-3 pb-1 flex flex-col gap-3">
                                <EmailField
                                    label={t('emailField.label')}
                                    placeholder={t('emailField.placeholder')}
                                    value={toEmailValue(form.orderCancelledEmail)}
                                    onChange={(v) => set('orderCancelledEmail', parseEmail(v))}
                                    disabled={isPending}
                                />
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col gap-2">
                        <Item
                            variant="ghost" rounded="md" padding="md" size="sm" grainy
                            icon={<TrendingDown />} iconVariant="primary"
                            label={t('lowStock.title')}
                            description={t('lowStock.toggleDesc')}
                            suffix={<Switch checked={form.lowStockEmailEnabled} onCheckedChange={(v) => set('lowStockEmailEnabled', v)} disabled />}
                        />
                        {form.lowStockEmailEnabled && form.alertsEnabled && (
                            <div className="px-3 pb-1 flex flex-col gap-3">
                                <EmailField
                                    label={t('emailField.label')}
                                    placeholder={t('emailField.placeholder')}
                                    value={toEmailValue(form.lowStockEmail)}
                                    onChange={(v) => set('lowStockEmail', parseEmail(v))}
                                    disabled={isPending}
                                />
                                <div className="flex items-center justify-between gap-4">
                                    <div className="space-y-0.5">
                                        <p className="text-sm font-medium">{t('lowStock.threshold.label')}</p>
                                        <p className="text-xs text-muted-foreground">{t('lowStock.threshold.description')}</p>
                                    </div>
                                    <Input
                                        type="number"
                                        min={1}
                                        step={1}
                                        className="w-24 text-right"
                                        value={form.lowStockThresholdOverride ?? ''}
                                        placeholder="—"
                                        onChange={(e) => {
                                            const v = parseInt(e.target.value);
                                            set('lowStockThresholdOverride', isNaN(v) ? null : v);
                                        }}
                                        disabled={isPending}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col gap-2">
                        <Item
                            variant="ghost" rounded="md" padding="md" size="sm" grainy
                            icon={<Package />} iconVariant="primary"
                            label={t('dailySummary.title')}
                            description={t('dailySummary.toggleDesc')}
                            suffix={<Switch checked={form.dailySummaryEnabled} onCheckedChange={(v) => set('dailySummaryEnabled', v)} disabled />}
                        />
                        {form.dailySummaryEnabled && form.alertsEnabled && (
                            <div className="px-3 pb-1 flex flex-col gap-3">
                                <EmailField
                                    label={t('emailField.label')}
                                    placeholder={t('emailField.placeholder')}
                                    value={toEmailValue(form.dailySummaryEmail)}
                                    onChange={(v) => set('dailySummaryEmail', parseEmail(v))}
                                    disabled={isPending}
                                />
                                <div className="flex items-center justify-between gap-4">
                                    <div className="space-y-0.5">
                                        <p className="text-sm font-medium">{t('dailySummary.hour.label')}</p>
                                        <p className="text-xs text-muted-foreground">{t('dailySummary.hour.description')}</p>
                                    </div>
                                    <select
                                        className="w-28 border rounded-md px-3 py-1.5 text-sm bg-background disabled:opacity-50"
                                        value={form.dailySummaryHour}
                                        onChange={(e) => set('dailySummaryHour', parseInt(e.target.value))}
                                        disabled={isPending}
                                    >
                                        {ALERT_HOURS_OF_DAY.map((h) => (
                                            <option key={h} value={h}>
                                                {String(h).padStart(2, '0')}:00
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="flex flex-col gap-2">
                        <Item
                            variant="ghost" rounded="md" padding="md" size="sm" grainy
                            icon={<Bell />} iconVariant="primary"
                            label={t('weeklyReport.title')}
                            description={t('weeklyReport.toggleDesc')}
                            suffix={<Switch checked={form.weeklyReportEnabled} onCheckedChange={(v) => set('weeklyReportEnabled', v)} disabled />}
                        />
                        {form.weeklyReportEnabled && form.alertsEnabled && (
                            <div className="px-3 pb-1 flex flex-col gap-3">
                                <EmailField
                                    label={t('emailField.label')}
                                    placeholder={t('emailField.placeholder')}
                                    value={toEmailValue(form.weeklyReportEmail)}
                                    onChange={(v) => set('weeklyReportEmail', parseEmail(v))}
                                    disabled={isPending}
                                />
                                <div className="flex items-center justify-between gap-4">
                                    <div className="space-y-0.5">
                                        <p className="text-sm font-medium">{t('weeklyReport.day.label')}</p>
                                        <p className="text-xs text-muted-foreground">{t('weeklyReport.day.description')}</p>
                                    </div>
                                    <select
                                        className="w-28 border rounded-md px-3 py-1.5 text-sm bg-background disabled:opacity-50"
                                        value={form.weeklyReportDay}
                                        onChange={(e) => set('weeklyReportDay', parseInt(e.target.value))}
                                        disabled={isPending}
                                    >
                                        {ALERT_DAYS_OF_WEEK.map((d) => (
                                            <option key={d} value={d}>
                                                {t(`weeklyReport.days.${d}`)}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}
                    </div>
                </BaseCardContent>
        </BaseCard>
    );
}
