'use client';

import { Bell, BellOff, Package, ShoppingCart, TrendingDown, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';

import { toast } from 'sonner';

import {
    BaseCard,
    BaseCardContent,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { Input } from '@/features/shadcn/components/ui/input';
import { Switch } from '@/features/shadcn/components/ui/switch';
import { updateStoreAlertSettingsAction } from '@/features/stores/actions/update-store-alert-settings.action';
import { AlertCard } from '@/features/stores/components/settings/alerts/alert-card';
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
        <div className="relative">
            <div className="absolute inset-0 z-10 flex items-start justify-center pt-10 pointer-events-none">
                <div className="flex items-center gap-2 rounded-full bg-muted/90 border border-border px-4 py-1.5 shadow-sm backdrop-blur-sm">
                    <Bell className="size-3.5 text-muted-foreground" />
                    <Text size="xs" className="text-muted-foreground font-medium">{t('comingSoon')}</Text>
                </div>
            </div>
            <div className="grid lg:grid-cols-2 gap-6 opacity-40 pointer-events-none select-none">
            <div className="lg:col-span-2">
                <BaseCard variant="default" rounded="md" grainy>
                    <BaseCardContent className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                                {form.alertsEnabled
                                    ? <Bell className="size-4 md:size-5 text-primary" />
                                    : <BellOff className="size-4 md:size-5 text-primary" />
                                }
                            </span>
                            <div className="space-y-0.5">
                                <Text size="sm" className="font-medium">{t('master.label')}</Text>
                                <Text size="xs" className="text-muted-foreground">{t('master.description')}</Text>
                            </div>
                        </div>
                        <Switch
                            checked={form.alertsEnabled}
                            onCheckedChange={(v) => set('alertsEnabled', v)}
                            disabled={isPending}
                        />
                    </BaseCardContent>
                </BaseCard>
            </div>

            <AlertCard
                icon={<ShoppingCart className="size-4 md:size-5 text-primary" />}
                title={t('newOrder.title')}
                enabled={form.alertsEnabled && form.newOrderEmailEnabled}
                isPending={isPending}
                toggleLabel={t('newOrder.toggle')}
                toggleDesc={t('newOrder.toggleDesc')}
                toggleChecked={form.newOrderEmailEnabled}
                onToggle={(v) => set('newOrderEmailEnabled', v)}
                masterDisabled={!form.alertsEnabled}
            >
                <EmailField
                    label={t('emailField.label')}
                    placeholder={t('emailField.placeholder')}
                    value={toEmailValue(form.newOrderEmail)}
                    onChange={(v) => set('newOrderEmail', parseEmail(v))}
                    disabled={isPending || !form.alertsEnabled || !form.newOrderEmailEnabled}
                />
            </AlertCard>

            <AlertCard
                icon={<X className="size-4 md:size-5 text-primary" />}
                title={t('orderCancelled.title')}
                enabled={form.alertsEnabled && form.orderCancelledEnabled}
                isPending={isPending}
                toggleLabel={t('orderCancelled.toggle')}
                toggleDesc={t('orderCancelled.toggleDesc')}
                toggleChecked={form.orderCancelledEnabled}
                onToggle={(v) => set('orderCancelledEnabled', v)}
                masterDisabled={!form.alertsEnabled}
            >
                <EmailField
                    label={t('emailField.label')}
                    placeholder={t('emailField.placeholder')}
                    value={toEmailValue(form.orderCancelledEmail)}
                    onChange={(v) => set('orderCancelledEmail', parseEmail(v))}
                    disabled={isPending || !form.alertsEnabled || !form.orderCancelledEnabled}
                />
            </AlertCard>

            <AlertCard
                icon={<TrendingDown className="size-4 md:size-5 text-primary" />}
                title={t('lowStock.title')}
                enabled={form.alertsEnabled && form.lowStockEmailEnabled}
                isPending={isPending}
                toggleLabel={t('lowStock.toggle')}
                toggleDesc={t('lowStock.toggleDesc')}
                toggleChecked={form.lowStockEmailEnabled}
                onToggle={(v) => set('lowStockEmailEnabled', v)}
                masterDisabled={!form.alertsEnabled}
            >
                <EmailField
                    label={t('emailField.label')}
                    placeholder={t('emailField.placeholder')}
                    value={toEmailValue(form.lowStockEmail)}
                    onChange={(v) => set('lowStockEmail', parseEmail(v))}
                    disabled={isPending || !form.alertsEnabled || !form.lowStockEmailEnabled}
                />
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('lowStock.threshold.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('lowStock.threshold.description')}</Text>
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
                        disabled={isPending || !form.alertsEnabled || !form.lowStockEmailEnabled}
                    />
                </div>
            </AlertCard>

            <AlertCard
                icon={<Package className="size-4 md:size-5 text-primary" />}
                title={t('dailySummary.title')}
                enabled={form.alertsEnabled && form.dailySummaryEnabled}
                isPending={isPending}
                toggleLabel={t('dailySummary.toggle')}
                toggleDesc={t('dailySummary.toggleDesc')}
                toggleChecked={form.dailySummaryEnabled}
                onToggle={(v) => set('dailySummaryEnabled', v)}
                masterDisabled={!form.alertsEnabled}
            >
                <EmailField
                    label={t('emailField.label')}
                    placeholder={t('emailField.placeholder')}
                    value={toEmailValue(form.dailySummaryEmail)}
                    onChange={(v) => set('dailySummaryEmail', parseEmail(v))}
                    disabled={isPending || !form.alertsEnabled || !form.dailySummaryEnabled}
                />
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('dailySummary.hour.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('dailySummary.hour.description')}</Text>
                    </div>
                    <select
                        className="w-28 border rounded-md px-3 py-1.5 text-sm bg-background disabled:opacity-50"
                        value={form.dailySummaryHour}
                        onChange={(e) => set('dailySummaryHour', parseInt(e.target.value))}
                        disabled={isPending || !form.alertsEnabled || !form.dailySummaryEnabled}
                    >
                        {ALERT_HOURS_OF_DAY.map((h) => (
                            <option key={h} value={h}>
                                {String(h).padStart(2, '0')}:00
                            </option>
                        ))}
                    </select>
                </div>
            </AlertCard>

            <AlertCard
                icon={<Bell className="size-4 md:size-5 text-primary" />}
                title={t('weeklyReport.title')}
                enabled={form.alertsEnabled && form.weeklyReportEnabled}
                isPending={isPending}
                toggleLabel={t('weeklyReport.toggle')}
                toggleDesc={t('weeklyReport.toggleDesc')}
                toggleChecked={form.weeklyReportEnabled}
                onToggle={(v) => set('weeklyReportEnabled', v)}
                masterDisabled={!form.alertsEnabled}
            >
                <EmailField
                    label={t('emailField.label')}
                    placeholder={t('emailField.placeholder')}
                    value={toEmailValue(form.weeklyReportEmail)}
                    onChange={(v) => set('weeklyReportEmail', parseEmail(v))}
                    disabled={isPending || !form.alertsEnabled || !form.weeklyReportEnabled}
                />
                <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <Text size="sm" className="font-medium">{t('weeklyReport.day.label')}</Text>
                        <Text size="xs" className="text-muted-foreground">{t('weeklyReport.day.description')}</Text>
                    </div>
                    <select
                        className="w-28 border rounded-md px-3 py-1.5 text-sm bg-background disabled:opacity-50"
                        value={form.weeklyReportDay}
                        onChange={(e) => set('weeklyReportDay', parseInt(e.target.value))}
                        disabled={isPending || !form.alertsEnabled || !form.weeklyReportEnabled}
                    >
                        {ALERT_DAYS_OF_WEEK.map((d) => (
                            <option key={d} value={d}>
                                {t(`weeklyReport.days.${d}`)}
                            </option>
                        ))}
                    </select>
                </div>
            </AlertCard>

            {isDirty && (
                <div className="lg:col-span-2 flex justify-end">
                    <Button onClick={handleSave} isLoading={isPending}>
                        {t('save')}
                    </Button>
                </div>
            )}
            </div>
        </div>
    );
}
