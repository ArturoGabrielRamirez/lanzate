"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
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
                <div className="flex items-center justify-between pt-2 border-t">
                    <Button variant="outline" onClick={onClose} disabled={ctx.isSubmitting}>
                        {t("cancel")}
                    </Button>
                    {/* An enabled method that can't be charged leaves step 6 invalid (M21) */}
                    <Button onClick={handleSave} disabled={ctx.isSubmitting || ctx.isStepValid[6] === false}>
                        {ctx.isSubmitting ? t("saving") : t("save")}
                    </Button>
                </div>
            </div>
        </CreateBranchContext.Provider>
    );
}
