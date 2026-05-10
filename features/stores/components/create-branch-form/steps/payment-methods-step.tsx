"use client";

import { OrderPaymentMethod, SurchargeType } from "@prisma/client";
import { ArrowLeft, HelpCircle, Info, Plus, Settings2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/features/global/components/button/button";
import { InputField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { Switch } from "@/features/shadcn/components/ui/switch";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { AdvancedPaymentSection } from "@/features/stores/components/create-branch-form/advanced-payment-section";
import { PaymentCollectionDataFields } from "@/features/stores/components/create-branch-form/payment-collection-data-fields";
import { PaymentMethodConfigDialog } from "@/features/stores/components/create-branch-form/payment-method-config-dialog";
import { AliasPill } from "@/features/stores/components/alias-pill";
import { MissingConfigBadge } from "@/features/stores/components/missing-config-badge";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
import type {
    BranchPaymentMethodConfig,
    PaymentMethodsStepProps,
} from "@/features/stores/types/branch-payment-methods.types";
import {
    buildInitialState,
    getKey,
    isMissingRequired,
    newCustomMethod,
} from "@/features/stores/utils/branch-payment-methods.utils";

export function PaymentMethodsStep({ inlineConfigMode = false }: PaymentMethodsStepProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");
    const tGlobal = useTranslations("global.actions");
    const { values, setValues, setStepValid } = useCreateBranchContext();

    const [methods, setMethods] = useState<BranchPaymentMethodConfig[]>(
        () => buildInitialState(values.paymentMethods)
    );
    // configOpen: tracks which method's Dialog is open (create flow only).
    const [configOpen, setConfigOpen] = useState<string | null>(null);
    // detailKey: tracks which method's inline panel is shown (inlineConfigMode only).
    const [detailKey, setDetailKey] = useState<string | null>(null);
    // detailDraft: local draft state for the inline config panel.
    const [detailDraft, setDetailDraft] = useState<BranchPaymentMethodConfig | null>(null);
    const [addingName, setAddingName] = useState<string | null>(null);

    const { control } = useForm({ defaultValues: {} });
    useFormStepSync(control, true, 6, () => { }, setStepValid);

    // Initialize draft when the inline panel opens for a method.
    useEffect(() => {
        if (detailKey) {
            const m = methods.find((m) => getKey(m) === detailKey);
            if (m) setDetailDraft(m);
        }
    }, [detailKey]); // eslint-disable-line react-hooks/exhaustive-deps

    const sync = useCallback((next: BranchPaymentMethodConfig[]) => {
        setMethods(next);
        setValues({ paymentMethods: next });
    }, [setValues]);

    const updateMethod = useCallback(
        (key: string, patch: Partial<BranchPaymentMethodConfig>) => {
            sync(methods.map((m) => getKey(m) === key ? { ...m, ...patch } : m));
        },
        [methods, sync]
    );

    const handleToggle = useCallback((key: string, checked: boolean) => {
        updateMethod(key, { isEnabled: checked });
        if (!checked) setConfigOpen((prev) => prev === key ? null : prev);
    }, [updateMethod]);

    const confirmAddCustom = useCallback(() => {
        const trimmed = addingName?.trim();
        if (!trimmed) return;
        const m = newCustomMethod(trimmed);
        sync([...methods, m]);
        setAddingName(null);
    }, [addingName, methods, sync]);

    const removeCustom = useCallback((key: string) => {
        sync(methods.filter((m) => getKey(m) !== key));
        setConfigOpen((prev) => prev === key ? null : prev);
    }, [methods, sync]);

    // ---- Inline panel (inlineConfigMode + detailKey set) ----
    if (inlineConfigMode && detailKey !== null && detailDraft !== null) {
        const isCustom = !!detailDraft.customKey;
        const isPercentage = detailDraft.surchargeType === SurchargeType.PERCENTAGE;
        const methodKey = isCustom ? OrderPaymentMethod.OTHER : detailDraft.method;
        const { Icon, className: iconClassName } = METHOD_META[methodKey];
        const methodName = isCustom
            ? (detailDraft.label || t("methods.OTHER"))
            : t(`methods.${detailDraft.method}`);

        const handleDetailChange = (patch: Partial<BranchPaymentMethodConfig>) => {
            setDetailDraft((prev) => ({ ...prev!, ...patch }));
        };

        const handleDetailSave = () => {
            updateMethod(detailKey, detailDraft);
            setDetailKey(null);
        };

        const handleDetailCancel = () => {
            setDetailKey(null);
        };

        return (
            <div className="space-y-4">
                {/* Back navigation */}
                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1.5 px-2"
                        onClick={handleDetailCancel}
                        aria-label={t("configure")}
                    >
                        <ArrowLeft className="size-4" />
                    </Button>
                    <span className="flex items-center gap-2 font-medium text-sm">
                        <Icon className={`size-5 shrink-0 ${iconClassName}`} />
                        {methodName}
                    </span>
                </div>

                {/* 1. Custom label */}
                <InputField
                    label={isCustom ? t("customMethodLabel") : t("customLabel")}
                    value={detailDraft.label ?? ""}
                    onChange={(e) => handleDetailChange({ label: e.target.value || undefined })}
                    placeholder={isCustom ? t("customMethodPlaceholder") : t("customLabelPlaceholder")}
                    maxLength={50}
                    isRequired={isCustom}
                    tooltip={isCustom ? undefined : t("customLabelHelper")}
                />

                {/* 2. Collection data fields */}
                {!isCustom && (
                    <PaymentCollectionDataFields
                        method={detailDraft.method}
                        config={detailDraft}
                        onChange={handleDetailChange}
                    />
                )}

                {/* 3. Advanced: surcharge + internal note */}
                <AdvancedPaymentSection
                    config={detailDraft}
                    onChange={handleDetailChange}
                    isPercentage={isPercentage}
                />

                {/* Save / Cancel row */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleDetailCancel}
                    >
                        {tGlobal("cancel")}
                    </Button>
                    <Button
                        type="button"
                        variant="default"
                        onClick={handleDetailSave}
                    >
                        {tGlobal("confirm")}
                    </Button>
                </div>
            </div>
        );
    }

    // ---- Grid view (list of method cards) ----
    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {methods.map((config) => {
                    const key = getKey(config);
                    const isCustom = !!config.customKey;
                    const { Icon, className } = METHOD_META[isCustom ? OrderPaymentMethod.OTHER : config.method];
                    const hasConfig = !!config.label || config.surchargeValue > 0 || !!config.alias || !!config.aliasMp;
                    const showAliasPill = (config.method === OrderPaymentMethod.TRANSFER && !!config.alias)
                        || (config.method === OrderPaymentMethod.MERCADOPAGO && !!config.aliasMp);
                    const aliasText = config.method === OrderPaymentMethod.MERCADOPAGO
                        ? (config.aliasMp ?? "")
                        : (config.alias ?? "");
                    const showMissingBadge = config.isEnabled && !isCustom && isMissingRequired(config);

                    return (
                        <div
                            key={key}
                            className="rounded-lg border p-3 space-y-2"
                            data-testid={`payment-method-row-${key}`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                    <Icon className={`size-5 shrink-0 ${className}`} />
                                    <span className="text-sm font-medium truncate">
                                        {isCustom
                                            ? (config.label || t("methods.OTHER"))
                                            : t(`methods.${config.method}`)}
                                    </span>
                                    {showAliasPill && (
                                        <AliasPill alias={aliasText} />
                                    )}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                    {showMissingBadge && (
                                        <MissingConfigBadge />
                                    )}

                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant={hasConfig ? "secondary" : "outline"}
                                                size="sm"
                                                className={`h-7 gap-1.5 px-2 ${!config.isEnabled ? "invisible pointer-events-none" : ""}`}
                                                tabIndex={config.isEnabled ? 0 : -1}
                                                onClick={() => {
                                                    if (!config.isEnabled) return;
                                                    if (inlineConfigMode) {
                                                        setDetailKey(key);
                                                    } else {
                                                        setConfigOpen(key);
                                                    }
                                                }}
                                            >
                                                <Settings2 className="size-3.5" />
                                                <span className="text-xs sm:hidden">{t("configure")}</span>
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent side="top">{t("configureTooltip")}</TooltipContent>
                                    </Tooltip>

                                    {isCustom && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                            onClick={() => removeCustom(key)}
                                            aria-label={t("removeCustomMethod")}
                                        >
                                            <Trash2 className="size-3.5" />
                                        </Button>
                                    )}

                                    <Switch
                                        checked={config.isEnabled}
                                        onCheckedChange={(checked) => handleToggle(key, checked)}
                                        aria-label={isCustom ? (config.label || t("methods.OTHER")) : t(`methods.${config.method}`)}
                                    />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {addingName === null ? (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-2"
                    onClick={() => setAddingName("")}
                >
                    <Plus className="size-4" />
                    {t("addCustomMethod")}
                </Button>
            ) : (
                <div className="flex gap-2">
                    <div className="flex-1">
                        <InputField
                            label=""
                            value={addingName}
                            onChange={(e) => setAddingName(e.target.value)}
                            placeholder={t("customMethodPlaceholder")}
                            maxLength={50}
                            autoFocus
                            hideLabel
                            ariaLabel={t("customMethodLabel")}
                            startIcon={<HelpCircle className="size-4 text-muted-foreground" />}
                            tooltip={t("customMethodTooltip")}
                        />
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        className="shrink-0"
                        onClick={confirmAddCustom}
                        disabled={!addingName.trim()}
                    >
                        {t("confirmAddCustomMethod")}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="shrink-0"
                        onClick={() => setAddingName(null)}
                    >
                        {t("cancelAddCustomMethod")}
                    </Button>
                </div>
            )}

            {/* Alias tip */}
            <div className="flex items-start gap-2 rounded-md bg-muted/30 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                <span>{t("aliasTip")}</span>
            </div>

            {/* Config dialog — create flow only (not inlineConfigMode) */}
            {!inlineConfigMode && configOpen && (() => {
                const cfg = methods.find((m) => getKey(m) === configOpen);
                if (!cfg) return null;
                return (
                    <PaymentMethodConfigDialog
                        open={true}
                        config={cfg}
                        onSave={(updated) => {
                            updateMethod(configOpen, updated);
                            setConfigOpen(null);
                        }}
                        onClose={() => setConfigOpen(null)}
                    />
                );
            })()}
        </div>
    );
}
