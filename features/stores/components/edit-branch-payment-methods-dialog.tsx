"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/features/global/components/dialog/dialog";
import { getAllBranchPaymentMethodsAction } from "@/features/stores/actions/get-all-branch-payment-methods.action";
import { BridgeContent } from "@/features/stores/components/edit-branch-payment-methods/bridge-content";
import { EditBranchPaymentMethodsProvider } from "@/features/stores/components/edit-branch-payment-methods/edit-branch-payment-methods-provider";
import { PaymentMethodsDialogSkeleton } from "@/features/stores/components/edit-branch-payment-methods/payment-methods-dialog-skeleton";
import { CREATE_BRANCH_INITIAL_VALUES } from "@/features/stores/constants/create-branch-form";
import type {
    DialogState,
    EditBranchPaymentMethodsDialogProps,
} from "@/features/stores/types/branch-payment-methods.types";
import type { CreateBranchFormState } from "@/features/stores/types/create-branch-form.types";
import { buildInitialState } from "@/features/stores/utils/branch-payment-methods.utils";

export function EditBranchPaymentMethodsDialog({
    branchId,
    storeId,
    trigger,
}: EditBranchPaymentMethodsDialogProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");
    const [state, setState] = useState<DialogState>({
        isOpen: false,
        isLoading: false,
        initialMethods: null,
    });

    const handleOpen = useCallback(() => {
        if (state.isOpen || state.isLoading) return;
        setState({ isOpen: true, isLoading: true, initialMethods: null });
    }, [state.isOpen, state.isLoading]);

    const handleClose = useCallback(() => {
        setState({ isOpen: false, isLoading: false, initialMethods: null });
    }, []);

    useEffect(() => {
        if (!state.isOpen || !state.isLoading) return;
        let cancelled = false;

        getAllBranchPaymentMethodsAction(branchId, storeId).then((result) => {
            if (cancelled) return;
            setState({
                isOpen: true,
                isLoading: false,
                initialMethods: result.hasError ? [] : (result.payload ?? []),
            });
        }).catch(() => {
            if (cancelled) return;
            setState({ isOpen: true, isLoading: false, initialMethods: [] });
        });

        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.isOpen]);

    const initialValues: CreateBranchFormState | undefined = state.initialMethods !== null
        ? {
            ...CREATE_BRANCH_INITIAL_VALUES,
            paymentMethods: buildInitialState(
                state.initialMethods.map((pm) => ({
                    method: pm.method,
                    customKey: pm.customKey,
                    isEnabled: pm.isEnabled,
                    label: pm.label ?? undefined,
                    surchargeType: pm.surchargeType,
                    surchargeValue: pm.surchargeValue,
                    alias: pm.alias ?? undefined,
                    cbu: pm.cbu ?? undefined,
                    bank: pm.bank ?? undefined,
                    accountHolder: pm.accountHolder ?? undefined,
                    cuit: pm.cuit ?? undefined,
                    aliasMp: pm.aliasMp ?? undefined,
                    paymentLink: pm.paymentLink ?? undefined,
                    internalNote: pm.internalNote ?? undefined,
                    cardBrands: pm.cardBrands ?? undefined,
                    qrImageUrl: pm.qrImageUrl ?? undefined,
                    posShowCollectionCard: pm.posShowCollectionCard,
                    posShowShareButtons: pm.posShowShareButtons,
                    posShowQr: pm.posShowQr,
                    posShowBrands: pm.posShowBrands,
                    showInStorefront: pm.showInStorefront,
                }))
            ),
        }
        : undefined;

    return (
        <Dialog
            open={state.isOpen}
            onOpenChange={(open) => { if (!open) handleClose(); }}
            responsive="drawer-mobile"
        >
            <DialogTrigger asChild onClick={handleOpen}>
                {trigger}
            </DialogTrigger>

            <DialogContent size="lg" className="overflow-hidden flex flex-col p-0 max-h-[90dvh]">
                <DialogTitle className="sr-only">{t("title")}</DialogTitle>

                {state.isLoading ? (
                    <PaymentMethodsDialogSkeleton />
                ) : initialValues ? (
                    <div className="p-4 md:p-6 overflow-y-auto">
                        <EditBranchPaymentMethodsProvider initialValues={initialValues}>
                            <BridgeContent branchId={branchId} storeId={storeId} onClose={handleClose} />
                        </EditBranchPaymentMethodsProvider>
                    </div>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
