"use client";

import { OrderPaymentMethod, SurchargeType } from "@prisma/client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/features/global/components/button/button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { InputField } from "@/features/global/components/form";
import { AdvancedPaymentSection } from "@/features/stores/components/create-branch-form/advanced-payment-section";
import { PaymentCollectionDataFields } from "@/features/stores/components/create-branch-form/payment-collection-data-fields";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
import type {
    BranchPaymentMethodConfig,
    PaymentMethodConfigDialogProps,
} from "@/features/stores/types/branch-payment-methods.types";

export function PaymentMethodConfigDialog({
    open,
    config,
    onSave,
    onClose,
}: PaymentMethodConfigDialogProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");
    const tGlobal = useTranslations("global.actions");

    const [draft, setDraft] = useState<BranchPaymentMethodConfig>(config);

    // Re-initialize draft whenever the dialog opens with a (potentially different) config.
    useEffect(() => {
        if (open) setDraft(config);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const handleChange = (patch: Partial<BranchPaymentMethodConfig>) => {
        setDraft((prev) => ({ ...prev, ...patch }));
    };

    const handleSave = () => {
        onSave(draft);
        onClose();
    };

    const handleCancel = () => {
        onClose();
    };

    const isCustom = !!config.customKey;
    const isPercentage = draft.surchargeType === SurchargeType.PERCENTAGE;

    // Derive display name: custom label > translated OTHER > translated method name.
    const methodKey = isCustom ? OrderPaymentMethod.OTHER : config.method;
    const { Icon, className: iconClassName } = METHOD_META[methodKey];
    const methodName = isCustom
        ? (config.label || t("methods.OTHER"))
        : t(`methods.${config.method}`);

    return (
        <Dialog
            responsive="drawer-mobile"
            open={open}
            onOpenChange={(isOpen) => { if (!isOpen) handleCancel(); }}
        >
            <DialogContent size="md" responsive="drawer-mobile">
                <DialogHeader>
                    <DialogTitle>
                        <span className="flex items-center gap-2">
                            <Icon className={`size-5 shrink-0 ${iconClassName}`} />
                            {methodName}
                        </span>
                    </DialogTitle>
                </DialogHeader>

                {/* Scrollable config body */}
                <div className="overflow-y-auto px-6 py-4 space-y-4">
                    {/* 1. Custom label */}
                    <InputField
                        label={isCustom ? t("customMethodLabel") : t("customLabel")}
                        value={draft.label ?? ""}
                        onChange={(e) => handleChange({ label: e.target.value || undefined })}
                        placeholder={isCustom ? t("customMethodPlaceholder") : t("customLabelPlaceholder")}
                        maxLength={50}
                        isRequired={isCustom}
                        tooltip={isCustom ? undefined : t("customLabelHelper")}
                    />

                    {/* 2. Collection data fields (only renders for TRANSFER / MERCADOPAGO) */}
                    {!isCustom && (
                        <PaymentCollectionDataFields
                            method={config.method}
                            config={draft}
                            onChange={handleChange}
                        />
                    )}

                    {/* 3. Advanced: surcharge + internal note */}
                    <AdvancedPaymentSection
                        config={draft}
                        onChange={handleChange}
                        isPercentage={isPercentage}
                    />
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={handleCancel} type="button">
                        {tGlobal("cancel")}
                    </Button>
                    <Button variant="default" onClick={handleSave} type="button">
                        {tGlobal("confirm")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
