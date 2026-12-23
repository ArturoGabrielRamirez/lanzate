"use client";

import { OrderPaymentMethod } from "@prisma/client";
import { AlertTriangle, HelpCircle, Info, Plus, Settings2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import { InputField, SwitchField } from "@/features/global/components/form";
import { Item } from "@/features/global/components/item/item";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { getStoreMpConnectedAction } from "@/features/stores/actions/get-store-mp-connected.action";
import { AliasPill } from "@/features/stores/components/alias-pill";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { PaymentMethodConfigDialog } from "@/features/stores/components/create-branch-form/payment-method-config-dialog";
import { MissingConfigBadge } from "@/features/stores/components/missing-config-badge";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
import type { BranchPaymentMethodConfig, PaymentMethodsStepProps } from "@/features/stores/types/branch-payment-methods.types";
import {
    buildInitialState,
    getKey,
    getMissingCollectionData,
    isMissingRequired,
    newCustomMethod,
} from "@/features/stores/utils/branch-payment-methods.utils";

export function PaymentMethodsStep({ storeId }: PaymentMethodsStepProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");
    const tRoot = useTranslations();
    const { values, setValues, setStepValid } = useCreateBranchContext();

    const [methods, setMethods] = useState<BranchPaymentMethodConfig[]>(
        () => buildInitialState(values.paymentMethods)
    );
    const [configOpen, setConfigOpen] = useState<string | null>(null);
    const [addingName, setAddingName] = useState<string | null>(null);

    // undefined until known — getMissingCollectionData gives MP the benefit of the doubt
    const [isMpConnected, setIsMpConnected] = useState<boolean | undefined>(undefined);
    useEffect(() => {
        if (!storeId) return;
        let cancelled = false;
        getStoreMpConnectedAction(storeId).then((result) => {
            if (!cancelled && !result.hasError) setIsMpConnected(result.payload ?? undefined);
        }).catch(() => { });
        return () => { cancelled = true; };
    }, [storeId]);

    // An enabled method that can't be charged makes the step invalid (M21),
    // the same rule updateBranchPaymentMethodsAction enforces
    const firstMissing = methods
        .filter((m) => m.isEnabled)
        .map((m) => getMissingCollectionData(m, { isMpConnected }))
        .find((missing) => missing !== null) ?? null;
    const isValid = firstMissing === null;

    const { control } = useForm({ defaultValues: {} });
    useFormStepSync(control, isValid, 6, () => { }, setStepValid);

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
        sync([...methods, newCustomMethod(trimmed)]);
        setAddingName(null);
    }, [addingName, methods, sync]);

    const removeCustom = useCallback((key: string) => {
        sync(methods.filter((m) => getKey(m) !== key));
        setConfigOpen((prev) => prev === key ? null : prev);
    }, [methods, sync]);

    const showAliasTip = methods.some(
        (m) => m.isEnabled && (m.method === OrderPaymentMethod.TRANSFER || m.method === OrderPaymentMethod.MERCADOPAGO),
    );

    const openConfig = methods.find((m) => getKey(m) === configOpen);

    return (
        <div className="space-y-3">
            {/* Only when there is an alias / payment link to show: transfer or Mercado Pago on */}
            {showAliasTip && (
                <Item
                    layout="horizontal"
                    size="sm"
                    padding="sm"
                    rounded="none"
                    iconRounded="none"
                    variant="info"
                    icon={<Info className="h-4 w-4" />}
                    iconVariant="info"
                    description={t("aliasTip")}
                />
            )}
            {firstMissing && (
                <Item
                    layout="horizontal"
                    size="sm"
                    padding="sm"
                    rounded="none"
                    iconRounded="none"
                    variant="warning"
                    icon={<AlertTriangle className="h-4 w-4" />}
                    iconVariant="warning"
                    description={tRoot(firstMissing)}
                    role="alert"
                    data-testid="payment-methods-missing-data"
                />
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {methods.map((config) => {
                    const key = getKey(config);
                    const isCustom = !!config.customKey;
                    const { Icon, className } = METHOD_META[isCustom ? OrderPaymentMethod.OTHER : config.method];
                    const showAliasPill = (config.method === OrderPaymentMethod.TRANSFER && !!config.alias)
                        || (config.method === OrderPaymentMethod.MERCADOPAGO && !!config.aliasMp);
                    const aliasText = config.method === OrderPaymentMethod.MERCADOPAGO
                        ? (config.aliasMp ?? "")
                        : (config.alias ?? "");
                    const methodName = isCustom
                        ? (config.label || t("methods.OTHER"))
                        : t(`methods.${config.method}`);
                    const showMissingBadge = config.isEnabled && !isCustom && isMissingRequired(config);

                    return (
                        <BaseSurface
                            key={key}
                            padding="sm"
                            rounded="none"
                            className="flex flex-col gap-2"
                            data-testid={`payment-method-row-${key}`}
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <Icon className={`size-5 shrink-0 ${className}`} />
                                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                    {methodName}
                                </span>
                                {isCustom && (
                                    <Button
                                        variant="ghost"
                                        size="icon-xs"
                                        className="text-muted-foreground! hover:text-destructive!"
                                        onClick={() => removeCustom(key)}
                                        aria-label={t("removeCustomMethod")}
                                    >
                                        <Trash2 className="size-3.5" />
                                    </Button>
                                )}
                                <SwitchField
                                    hideLabel
                                    label={methodName}
                                    checked={config.isEnabled}
                                    onCheckedChange={(checked) => handleToggle(key, checked)}
                                />
                            </div>

                            {/* Status line: what is missing or configured, plus the configure action.
                                Kept (invisible) when the method is off so the card never changes height. */}
                            <div className={`flex items-center gap-2 min-h-7 ${config.isEnabled ? "" : "invisible"}`}>
                                <div className="flex min-w-0 flex-1 items-center">
                                    {showMissingBadge ? (
                                        <MissingConfigBadge />
                                    ) : showAliasPill ? (
                                        <AliasPill alias={aliasText} />
                                    ) : null}
                                </div>
                                <Button
                                    variant="ghost"
                                    size="xs"
                                    className="shrink-0"
                                    tooltip={t("configureTooltip")}
                                    startIcon={<Settings2 className="size-3.5" />}
                                    tabIndex={config.isEnabled ? 0 : -1}
                                    onClick={() => config.isEnabled && setConfigOpen(key)}
                                >
                                    {t("configure")}
                                </Button>
                            </div>
                        </BaseSurface>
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
                    <CancelButton
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="shrink-0"
                        label={t("cancelAddCustomMethod")}
                        onClick={() => setAddingName(null)}
                    />
                </div>
            )}

            {openConfig && (
                <PaymentMethodConfigDialog
                    open={true}
                    config={openConfig}
                    isMpConnected={isMpConnected}
                    onSave={(updated) => {
                        updateMethod(configOpen!, updated);
                        setConfigOpen(null);
                    }}
                    onClose={() => setConfigOpen(null)}
                />
            )}
        </div>
    );
}
