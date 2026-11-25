"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { DialogFormFooter } from "@/features/global/components/dialog/dialog-form-footer";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateBranchPaymentMethodsAction } from "@/features/stores/actions/update-branch-payment-methods.action";
import { CreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { PaymentMethodsStep } from "@/features/stores/components/create-branch-form/steps/payment-methods-step";
import { useEditBranchPaymentMethodsContext } from "@/features/stores/components/edit-branch-payment-methods/edit-branch-payment-methods-provider";
import type { BridgeContentProps } from "@/features/stores/types/branch-payment-methods.types";

export function BridgeContent({ branchId, storeId, onClose }: BridgeContentProps) {
    const t = useTranslations("store.branches.detail.paymentMethods");
    const tError = useTranslations();
    const ctx = useEditBranchPaymentMethodsContext();

    const handleSave = useCallback(() => {
        ctx.setIsSubmitting(true);
        startTransition(async () => {
            try {
                const result = await updateBranchPaymentMethodsAction({
                    branchId,
                    storeId,
                    methods: ctx.values.paymentMethods,
                });
                if (result.hasError) {
                    toast.error(translateMessageKey(result.message, tError, t("saveError"), result.messageValues));
                    return;
                }
                toast.success(t("saveSuccess"));
                onClose();
            } catch {
                toast.error(t("saveError"));
            } finally {
                ctx.setIsSubmitting(false);
            }
        });
    }, [branchId, storeId, ctx, onClose, t, tError]);

    return (
        <CreateBranchContext.Provider value={ctx}>
            <div className="flex flex-col gap-4">
                <PaymentMethodsStep storeId={storeId} />
                {/* Inside the dialog's padded scroll wrapper: the line stays inside its padding.
                    An enabled method that can't be charged leaves step 6 invalid (M21) */}
                <DialogFormFooter
                    submit="save"
                    submitLabel={ctx.isSubmitting ? t("saving") : t("save")}
                    onSubmit={handleSave}
                    submitDisabled={ctx.isStepValid[6] === false}
                    cancelLabel={t("cancel")}
                    onCancel={onClose}
                    isPending={ctx.isSubmitting}
                    bleed={false}
                />
            </div>
        </CreateBranchContext.Provider>
    );
}
