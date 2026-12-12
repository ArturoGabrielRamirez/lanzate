"use client";

import {
  Bell,
  BellOff,
  CalendarClock,
  Package,
  ShoppingCart,
  TrendingDown,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { NumberField, SwitchField } from '@/features/global/components/form';
import { SelectField } from "@/features/global/components/form/select-field";
import { Item } from "@/features/global/components/item/item";
import { SettingsSection } from "@/features/global/components/settings-section";
import { Text } from "@/features/global/components/typography/text/text";
import { updateStoreAlertSettingsAction } from "@/features/stores/actions/update-store-alert-settings.action";
import { EmailField } from "@/features/stores/components/settings/alerts/email-field";
import {
  ALERT_DAYS_OF_WEEK,
  ALERT_HOURS_OF_DAY,
} from "@/features/stores/constants/alert-settings.constants";
import type { AlertFormState } from "@/features/stores/types/alert-settings.types";
import type { AlertSettingsContentProps } from "@/features/stores/types/components";
import {
  isAlertFormDirty,
  parseEmail,
  toAlertFormState,
  toEmailValue,
} from "@/features/stores/utils/alert-settings.utils";

export function AlertSettingsContent({
  storeId,
  settings,
}: AlertSettingsContentProps) {
  const t = useTranslations("store.settings.alerts");
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState<AlertFormState>(toAlertFormState(settings));

  const isDirty = isAlertFormDirty(form, settings);

  function set<K extends keyof AlertFormState>(
    key: K,
    value: AlertFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave() {
    startTransition(async () => {
      const result = await updateStoreAlertSettingsAction({ storeId, ...form });
      if (result.hasError) {
        toast.error(t("saveError"));
      } else {
        toast.success(t("saveSuccess"));
      }
    });
  }

  return (
    <SettingsSection
      tag={t("tag")}
      title={t("title")}
      description={t("description")}
      status={isDirty ? <Badge variant="warning">{t("unsaved")}</Badge> : undefined}
      footer={
        isDirty ? (
          <div className="flex justify-end p-3">
            <Button size="sm" onClick={handleSave} isLoading={isPending} data-settings-save>
              {t("save")}
            </Button>
          </div>
        ) : undefined
      }
    >
        <Item
          variant="warning"
          rounded="none"
          padding="none"
          size="sm"
          icon={<Bell />}
          iconVariant="warning"
          label={t("comingSoon")}
        />
        <Item
          variant="ghost"
          rounded="none"
          padding="none"
          size="sm"
          className="opacity-50"
          icon={form.alertsEnabled ? <Bell /> : <BellOff />}
          iconVariant="primary" iconSize="xs" iconRounded="control"
          label={t("master.label")}
          description={t("master.description")}
          suffix={
            <SwitchField hideLabel label={t("master.label")}
              checked={form.alertsEnabled}
              onCheckedChange={(v) => set("alertsEnabled", v)}
              disabled
            />
          }
        />
        <div className="flex flex-col gap-2">
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            className="opacity-50"
            icon={<ShoppingCart />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("newOrder.title")}
            description={t("newOrder.toggleDesc")}
            suffix={
              <SwitchField hideLabel label={t("newOrder.title")}
                checked={form.newOrderEmailEnabled}
                onCheckedChange={(v) => set("newOrderEmailEnabled", v)}
                disabled
              />
            }
          />
          {form.newOrderEmailEnabled && form.alertsEnabled && (
            <div className="px-3 pb-1 flex flex-col gap-3">
              <EmailField
                label={t("emailField.label")}
                placeholder={t("emailField.placeholder")}
                value={toEmailValue(form.newOrderEmail)}
                onChange={(v) => set("newOrderEmail", parseEmail(v))}
                disabled
              />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            className="opacity-50"
            icon={<X />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("orderCancelled.title")}
            description={t("orderCancelled.toggleDesc")}
            suffix={
              <SwitchField hideLabel label={t("orderCancelled.title")}
                checked={form.orderCancelledEnabled}
                onCheckedChange={(v) => set("orderCancelledEnabled", v)}
                disabled
              />
            }
          />
          {form.orderCancelledEnabled && form.alertsEnabled && (
            <div className="px-3 pb-1 flex flex-col gap-3">
              <EmailField
                label={t("emailField.label")}
                placeholder={t("emailField.placeholder")}
                value={toEmailValue(form.orderCancelledEmail)}
                onChange={(v) => set("orderCancelledEmail", parseEmail(v))}
                disabled
              />
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            className="opacity-50"
            icon={<TrendingDown />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("lowStock.title")}
            description={t("lowStock.toggleDesc")}
            suffix={
              <SwitchField hideLabel label={t("lowStock.title")}
                checked={form.lowStockEmailEnabled}
                onCheckedChange={(v) => set("lowStockEmailEnabled", v)}
                disabled
              />
            }
          />
          {form.lowStockEmailEnabled && form.alertsEnabled && (
            <div className="px-3 pb-1 flex flex-col gap-3">
              <EmailField
                label={t("emailField.label")}
                placeholder={t("emailField.placeholder")}
                value={toEmailValue(form.lowStockEmail)}
                onChange={(v) => set("lowStockEmail", parseEmail(v))}
                disabled
              />
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Text size="xs" tone="inherit" weight="medium">
                    {t("lowStock.threshold.label")}
                  </Text>
                  <Text size="caption">
                    {t("lowStock.threshold.description")}
                  </Text>
                </div>
                <NumberField
                  hideLabel
                  label={t("lowStock.threshold.label")}
                  placeholder="—"
                  min={1}
                  step={1}
                  allowDecimals={false}
                  className="w-24"
                  value={form.lowStockThresholdOverride ?? null}
                  controlledOnChange={(value) => set("lowStockThresholdOverride", value)}
                  disabled
                />
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            className="opacity-50"
            icon={<Package />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("dailySummary.title")}
            description={t("dailySummary.toggleDesc")}
            suffix={
              <SwitchField hideLabel label={t("dailySummary.title")}
                checked={form.dailySummaryEnabled}
                onCheckedChange={(v) => set("dailySummaryEnabled", v)}
                disabled
              />
            }
          />
          {form.dailySummaryEnabled && form.alertsEnabled && (
            <div className="px-3 pb-1 flex flex-col gap-3">
              <EmailField
                label={t("emailField.label")}
                placeholder={t("emailField.placeholder")}
                value={toEmailValue(form.dailySummaryEmail)}
                onChange={(v) => set("dailySummaryEmail", parseEmail(v))}
                disabled
              />
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Text size="xs" tone="inherit" weight="medium">
                    {t("dailySummary.hour.label")}
                  </Text>
                  <Text size="caption">
                    {t("dailySummary.hour.description")}
                  </Text>
                </div>
                <SelectField
                  hideLabel
                  label={t("dailySummary.hour.label")}
                  className="w-28 shrink-0"
                  value={String(form.dailySummaryHour)}
                  onChange={(value) => set("dailySummaryHour", parseInt(value))}
                  options={ALERT_HOURS_OF_DAY.map((h) => ({
                    value: String(h),
                    label: `${String(h).padStart(2, "0")}:00`,
                  }))}
                  disabled
                />
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Item
            variant="ghost"
            rounded="none"
            padding="none"
            size="sm"
            className="opacity-50"
            icon={<Bell />}
            iconVariant="primary" iconSize="xs" iconRounded="control"
            label={t("weeklyReport.title")}
            description={t("weeklyReport.toggleDesc")}
            suffix={
              <SwitchField hideLabel label={t("weeklyReport.title")}
                checked={form.weeklyReportEnabled}
                onCheckedChange={(v) => set("weeklyReportEnabled", v)}
                disabled
              />
            }
          />
          {form.weeklyReportEnabled && form.alertsEnabled && (
            <div className="px-3 pb-1 flex flex-col gap-3">
              <EmailField
                label={t("emailField.label")}
                placeholder={t("emailField.placeholder")}
                value={toEmailValue(form.weeklyReportEmail)}
                onChange={(v) => set("weeklyReportEmail", parseEmail(v))}
                disabled
              />
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Text size="xs" tone="inherit" weight="medium">
                    {t("weeklyReport.day.label")}
                  </Text>
                  <Text size="caption">
                    {t("weeklyReport.day.description")}
                  </Text>
                </div>
                <SelectField
                  hideLabel
                  label={t("weeklyReport.day.label")}
                  className="w-28 shrink-0"
                  value={String(form.weeklyReportDay)}
                  onChange={(value) => set("weeklyReportDay", parseInt(value))}
                  options={ALERT_DAYS_OF_WEEK.map((d) => ({
                    value: String(d),
                    label: t(`weeklyReport.days.${d}`),
                  }))}
                  disabled
                />
              </div>
            </div>
          )}
        </div>
        {/* ── Expiry alert threshold ── */}
        <Item
          variant="ghost"
          rounded="none"
          padding="none"
          size="sm"
          icon={<CalendarClock />}
          iconVariant="primary" iconSize="xs" iconRounded="control"
          label={t("expiryThreshold.label")}
          description={t("expiryThreshold.description")}
          suffix={
            <NumberField
              hideLabel
              showStepper
              label={t("expiryThreshold.label")}
              min={1}
              max={90}
              step={1}
              allowDecimals={false}
              className="w-36"
              value={form.expiryAlertDaysThreshold}
              controlledOnChange={(value) => set("expiryAlertDaysThreshold", value ?? 7)}
              disabled={isPending}
            />
          }
        />
    </SettingsSection>
  );
}
