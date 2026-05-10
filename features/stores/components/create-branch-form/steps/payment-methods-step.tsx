"use client";

import { OrderPaymentMethod, SurchargeType } from "@prisma/client";
import { HelpCircle, Info, Plus, Settings2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/features/global/components/button/button";
import { InputField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/features/shadcn/components/ui/collapsible";
import { Switch } from "@/features/shadcn/components/ui/switch";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { AdvancedPaymentSection } from "@/features/stores/components/create-branch-form/advanced-payment-section";
import { PaymentCollectionDataFields } from "@/features/stores/components/create-branch-form/payment-collection-data-fields";
import { AliasPill } from "@/features/stores/components/alias-pill";
import { MissingConfigBadge } from "@/features/stores/components/missing-config-badge";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
import type { BranchPaymentMethodConfig } from "@/features/stores/types/branch-payment-methods.types";
import { buildInitialState, getKey, isMissingRequired, newCustomMethod } from "@/features/stores/utils/branch-payment-methods.utils";

export function PaymentMethodsStep() {
    const t = useTranslations("store.create.branch.steps.paymentMethods");
    const { values, setValues, setStepValid } = useCreateBranchContext();

    const [methods, setMethods] = useState<BranchPaymentMethodConfig[]>(
        () => buildInitialState(values.paymentMethods)
    );
    const [openConfig, setOpenConfig] = useState<string | null>(null);
    const [addingName, setAddingName] = useState<string | null>(null);

    const { control } = useForm({ defaultValues: {} });
    useFormStepSync(control, true, 6, () => { }, setStepValid);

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
        if (!checked) setOpenConfig((prev) => prev === key ? null : prev);
    }, [updateMethod]);

    const toggleConfig = useCallback((key: string) => {
        setOpenConfig((prev) => prev === key ? null : key);
    }, []);

    const confirmAddCustom = useCallback(() => {
        const trimmed = addingName?.trim();
        if (!trimmed) return;
        const m = newCustomMethod(trimmed);
        sync([...methods, m]);
        setAddingName(null);
    }, [addingName, methods, sync]);

    const removeCustom = useCallback((key: string) => {
        sync(methods.filter((m) => getKey(m) !== key));
        setOpenConfig((prev) => prev === key ? null : prev);
    }, [methods, sync]);

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {methods.map((config) => {
                    const key = getKey(config);
                    const isCustom = !!config.customKey;
                    const { Icon, className } = METHOD_META[isCustom ? OrderPaymentMethod.OTHER : config.method];
                    const isPercentage = config.surchargeType === SurchargeType.PERCENTAGE;
                    const isConfigOpen = openConfig === key;
                    const hasConfig = !!config.label || config.surchargeValue > 0 || !!config.alias || !!config.aliasMp;
                    const showAliasPill = (config.method === OrderPaymentMethod.TRANSFER && !!config.alias)
                        || (config.method === OrderPaymentMethod.MERCADOPAGO && !!config.aliasMp);
                    const aliasText = config.method === OrderPaymentMethod.MERCADOPAGO
                        ? (config.aliasMp ?? "")
                        : (config.alias ?? "");
                    const showMissingBadge = config.isEnabled && !isCustom && isMissingRequired(config);

                    return (
                        <Collapsible
                            key={key}
                            open={isConfigOpen}
                            onOpenChange={() => config.isEnabled && toggleConfig(key)}
                        >
                            <div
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
                                                <CollapsibleTrigger asChild>
                                                    <Button
                                                        variant={isConfigOpen || hasConfig ? "secondary" : "outline"}
                                                        size="sm"
                                                        className={`h-7 gap-1.5 px-2 ${!config.isEnabled ? "invisible pointer-events-none" : ""}`}
                                                        tabIndex={config.isEnabled ? 0 : -1}
                                                    >
                                                        <Settings2 className="size-3.5" />
                                                        <span className="text-xs sm:hidden">{t("configure")}</span>
                                                    </Button>
                                                </CollapsibleTrigger>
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

                                <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-up-2 data-[state=open]:slide-down-2">
                                    <div className="space-y-2 pt-2 border-t">
                                        {/* 1. Custom label */}
                                        <InputField
                                            label={isCustom ? t("customMethodLabel") : t("customLabel")}
                                            value={config.label ?? ""}
                                            onChange={(e) => updateMethod(key, { label: e.target.value || undefined })}
                                            placeholder={isCustom ? t("customMethodPlaceholder") : t("customLabelPlaceholder")}
                                            maxLength={50}
                                            isRequired={isCustom}
                                            tooltip={isCustom ? undefined : t("customLabelHelper")}
                                        />

                                        {/* 2. Datos de cobro (only for TRANSFER and MERCADOPAGO) */}
                                        {!isCustom && (
                                            <PaymentCollectionDataFields
                                                method={config.method}
                                                config={config}
                                                onChange={(patch) => updateMethod(key, patch)}
                                            />
                                        )}

                                        {/* 3. Avanzado · Recargo y notas */}
                                        <AdvancedPaymentSection
                                            config={config}
                                            onChange={(patch) => updateMethod(key, patch)}
                                            isPercentage={isPercentage}
                                        />
                                    </div>
                                </CollapsibleContent>
                            </div>
                        </Collapsible>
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
        </div>
    );
}
