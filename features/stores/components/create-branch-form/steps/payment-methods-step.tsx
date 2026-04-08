"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { OrderPaymentMethod, SurchargeType } from "@prisma/client";
import { Banknote, Building2, ChevronDown, CreditCard, HelpCircle, Plus, Settings2, Trash2, UserCheck } from "lucide-react";
import { SiMercadopago } from "react-icons/si";
import type { LucideIcon } from "lucide-react";
import type { IconType } from "react-icons";

import { InputField, NumberField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { Button } from "@/features/global/components/button/button";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/features/shadcn/components/ui/collapsible";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/features/shadcn/components/ui/dropdown-menu";
import { Switch } from "@/features/shadcn/components/ui/switch";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import type { BranchPaymentMethodConfig } from "@/features/stores/types/branch-payment-methods.types";

type MethodMeta = { Icon: LucideIcon | IconType; className: string };

const METHOD_META: Record<OrderPaymentMethod, MethodMeta> = {
    [OrderPaymentMethod.CASH]:        { Icon: Banknote,      className: "text-emerald-500" },
    [OrderPaymentMethod.CARD]:        { Icon: CreditCard,    className: "text-violet-500" },
    [OrderPaymentMethod.TRANSFER]:    { Icon: Building2,     className: "text-blue-500" },
    [OrderPaymentMethod.MERCADOPAGO]: { Icon: SiMercadopago, className: "text-sky-400" },
    [OrderPaymentMethod.ACCOUNT]:     { Icon: UserCheck,     className: "text-amber-500" },
    [OrderPaymentMethod.OTHER]:       { Icon: HelpCircle,    className: "text-muted-foreground" },
};

// Fixed methods shown in order (OTHER excluded — handled separately as custom)
const FIXED_METHODS: OrderPaymentMethod[] = [
    OrderPaymentMethod.CASH,
    OrderPaymentMethod.CARD,
    OrderPaymentMethod.TRANSFER,
    OrderPaymentMethod.MERCADOPAGO,
    OrderPaymentMethod.ACCOUNT,
];

function buildInitialState(existing: BranchPaymentMethodConfig[]): BranchPaymentMethodConfig[] {
    const fixed = FIXED_METHODS.map((method) => {
        const found = existing.find((m) => m.method === method && !m.customKey);
        return found ?? { method, customKey: null, isEnabled: false, label: undefined, surchargeType: SurchargeType.PERCENTAGE, surchargeValue: 0 };
    });
    const custom = existing.filter((m) => m.customKey);
    return [...fixed, ...custom];
}

function newCustomMethod(label: string): BranchPaymentMethodConfig {
    return {
        method: OrderPaymentMethod.OTHER,
        customKey: crypto.randomUUID(),
        isEnabled: true,
        label,
        surchargeType: SurchargeType.PERCENTAGE,
        surchargeValue: 0,
    };
}

export function PaymentMethodsStep() {
    const t = useTranslations("store.create.branch.steps.paymentMethods");
    const { values, setValues, setStepValid } = useCreateBranchContext();

    const [methods, setMethods] = useState<BranchPaymentMethodConfig[]>(
        () => buildInitialState(values.paymentMethods)
    );
    const [openConfig, setOpenConfig] = useState<Set<string>>(new Set());
    const [addingName, setAddingName] = useState<string | null>(null);

    const { control } = useForm({ defaultValues: {} });
    useFormStepSync(control, true, 6, () => {}, setStepValid);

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
        if (!checked) setOpenConfig((prev) => { const s = new Set(prev); s.delete(key); return s; });
    }, [updateMethod]);

    const toggleConfig = useCallback((key: string) => {
        setOpenConfig((prev) => {
            const s = new Set(prev);
            s.has(key) ? s.delete(key) : s.add(key);
            return s;
        });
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
        setOpenConfig((prev) => { const s = new Set(prev); s.delete(key); return s; });
    }, [methods, sync]);

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {methods.map((config) => {
                    const key = getKey(config);
                    const isCustom = !!config.customKey;
                    const { Icon, className } = METHOD_META[isCustom ? OrderPaymentMethod.OTHER : config.method];
                    const isPercentage = config.surchargeType === SurchargeType.PERCENTAGE;
                    const isConfigOpen = openConfig.has(key);
                    const hasConfig = !!config.label || config.surchargeValue > 0;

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
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {/* Configure button — same for fixed and custom */}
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

                                        {/* Trash button — only for custom methods */}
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
                                        <InputField
                                            label={isCustom ? t("customMethodLabel") : t("customLabel")}
                                            value={config.label ?? ""}
                                            onChange={(e) => updateMethod(key, { label: e.target.value || undefined })}
                                            placeholder={isCustom ? t("customMethodPlaceholder") : t("customLabelPlaceholder")}
                                            maxLength={50}
                                            isRequired={isCustom}
                                            tooltip={isCustom ? undefined : t("customLabelHelper")}
                                        />
                                        <SurchargeField
                                            isPercentage={isPercentage}
                                            value={config.surchargeValue}
                                            label={isPercentage ? t("surchargeValuePercentage") : t("surchargeValueFixed")}
                                            percentageLabel={`${t("surchargeTypePercentage")} — ${t("surchargeValuePercentage")}`}
                                            fixedLabel={`${t("surchargeTypeFixed")} — ${t("surchargeValueFixed")}`}
                                            onTypeChange={(type) => updateMethod(key, { surchargeType: type })}
                                            onValueChange={(val) => updateMethod(key, { surchargeValue: val })}
                                        />
                                    </div>
                                </CollapsibleContent>
                            </div>
                        </Collapsible>
                    );
                })}
            </div>

            {/* Add custom method — inline input on click, then confirm to create */}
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
        </div>
    );
}

/** Returns a stable key for a method config (customKey for custom, method name for fixed). */
function getKey(config: BranchPaymentMethodConfig): string {
    return config.customKey ?? config.method;
}

/** Reusable surcharge input: NumberField with dropdown type selector as prefix. */
function SurchargeField({
    isPercentage,
    value,
    label,
    percentageLabel,
    fixedLabel,
    onTypeChange,
    onValueChange,
}: {
    isPercentage: boolean;
    value: number;
    label: string;
    percentageLabel: string;
    fixedLabel: string;
    onTypeChange: (type: SurchargeType) => void;
    onValueChange: (val: number) => void;
}) {
    return (
        <NumberField
            label={label}
            value={value || null}
            controlledOnChange={(val) => onValueChange(val ?? 0)}
            min={0}
            max={isPercentage ? 100 : undefined}
            step={isPercentage ? 0.1 : 1}
            prefix={
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className="flex items-center gap-0.5 font-mono hover:text-foreground transition-colors"
                        >
                            {isPercentage ? "%" : "$"}
                            <ChevronDown className="!size-3" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                        <DropdownMenuItem onSelect={() => onTypeChange(SurchargeType.PERCENTAGE)}>
                            {percentageLabel}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onTypeChange(SurchargeType.FIXED)}>
                            {fixedLabel}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            }
        />
    );
}
