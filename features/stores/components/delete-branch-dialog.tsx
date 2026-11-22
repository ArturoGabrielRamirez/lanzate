"use client";

import { AlertTriangle, ArrowRightLeft, ShieldAlert, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import type { BranchCashBlockers } from "@/features/cash-registers/types/cash-registers.types";
import {
    BaseCard,
    BaseCardContent,
} from "@/features/global/components/base-card";
import { ActionButton } from "@/features/global/components/button/action-button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { Item } from "@/features/global/components/item/item";
import { Spinner } from "@/features/global/components/spinner/spinner";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { Input } from "@/features/shadcn/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/features/shadcn/components/ui/select";
import { deleteBranchAction } from "@/features/stores/actions/delete-branch.action";
import { getBranchCashBlockersAction } from "@/features/stores/actions/get-branch-cash-blockers.action";
import { getBranchHasOpenOrdersAction } from "@/features/stores/actions/get-branch-has-open-orders.action";
import { getBranchStockSummaryAction } from "@/features/stores/actions/get-branch-stock-summary.action";
import { getStoreBranchesAction } from "@/features/stores/actions/get-store-branches.action";
import { transferMainAndDeleteBranchAction } from "@/features/stores/actions/transfer-main-and-delete-branch.action";
import { BranchStockSummaryStats } from "@/features/stores/components/branch-stock-summary-stats";
import { BRANCH_CASH_BLOCKER_ITEMS, BRANCH_ERROR_MESSAGES } from "@/features/stores/constants";
import type { BranchStockResolutionInput } from "@/features/stores/types/branch";
import type { BranchStockSummaryData } from "@/features/stores/types/branch-detail.types";

interface DeleteBranchDialogProps {
    branchId: string;
    storeId: string;
    branchName: string;
    /** Store subdomain — used to build the "view products" link in the stock summary (stock step). */
    subdomain: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Called after a successful delete — e.g. redirect away from a branch detail page. */
    onDeleted?: () => void;
}

type Step = "loading" | "lastBranch" | "hasOpenOrders" | "hasCashBlockers" | "chooseMain" | "warning" | "stock";
// What the user picked for the stock, or nothing yet. The options come from the type the server takes, so a new one shows up here too.
type StockChoice = BranchStockResolutionInput["type"] | null;

/**
 * DeleteBranchDialog
 *
 * Single delete flow for every entry point (branch list card, branch detail
 * page). Context (isMain / isLastBranch / otherBranches / hasStock) is
 * fetched fresh whenever the dialog opens, so every caller only needs to
 * pass branchId/storeId/branchName — no pre-fetching required.
 *
 * Steps: [chooseMain →] warning [→ stock] — chooseMain only for the main
 * branch, stock only when the branch actually has stock > 0.
 *
 * Dead ends, shown instead of the steps: the last branch, orders in progress,
 * and what the branch's cash registers still hold (an open shift, cash left
 * inside, pending supplier payments) — each says how to resolve it. The
 * services enforce all of them again on confirm.
 */
export function DeleteBranchDialog({
    branchId,
    storeId,
    branchName,
    subdomain,
    open,
    onOpenChange,
    onDeleted,
}: DeleteBranchDialogProps) {
    const t = useTranslations("store.branches.deleteFlow");
    const tStockSummary = useTranslations("store.branches.detail.stockSummary");
    const tGlobal = useTranslations();
    const [isPending, startTransition] = useTransition();

    const [step, setStep] = useState<Step>("loading");
    const [otherBranches, setOtherBranches] = useState<{ id: string; name: string }[]>([]);
    const [hasStock, setHasStock] = useState(false);
    const [stockSummary, setStockSummary] = useState<BranchStockSummaryData | null>(null);
    const [isMain, setIsMain] = useState(false);
    const [cashBlockers, setCashBlockers] = useState<BranchCashBlockers | null>(null);

    const [selectedNewMain, setSelectedNewMain] = useState("");
    const [confirmText, setConfirmText] = useState("");
    const [stockChoice, setStockChoice] = useState<StockChoice>(null);
    const [destinationBranchId, setDestinationBranchId] = useState("");

    const isConfirmed = confirmText === branchName;

    useEffect(() => {
        if (!open) return;

        setStep("loading");
        setSelectedNewMain("");
        setConfirmText("");
        setStockChoice(null);
        setDestinationBranchId("");
        setStockSummary(null);
        setCashBlockers(null);

        let cancelled = false;

        Promise.all([
            getStoreBranchesAction(storeId),
            getBranchStockSummaryAction(branchId, storeId),
            getBranchHasOpenOrdersAction(branchId, storeId),
            getBranchCashBlockersAction(branchId, storeId),
        ]).then(([branchesResult, stockResult, openOrdersResult, cashBlockersResult]) => {
            if (cancelled) return;

            const branches = branchesResult.payload ?? [];
            const branch = branches.find((b) => b.id === branchId);
            const others = branches
                .filter((b) => b.id !== branchId)
                .map((b) => ({ id: b.id, name: b.name }));
            const stockTotal = stockResult.payload?.totalUnits ?? 0;
            // If this hint could not be loaded, the flow goes on: the service rejects on confirm.
            const blockers = cashBlockersResult.payload ?? null;
            const hasCashBlockers =
                !!blockers &&
                (blockers.hasOpenShifts || blockers.hasCashInRegisters || blockers.hasPendingSupplierPayments);

            setOtherBranches(others);
            setHasStock(stockTotal > 0);
            setStockSummary(stockResult.payload ?? null);
            setIsMain(branch?.isMain ?? false);
            setCashBlockers(blockers);

            if (branches.length <= 1) {
                setStep("lastBranch");
            } else if (openOrdersResult.payload) {
                setStep("hasOpenOrders");
            } else if (hasCashBlockers) {
                setStep("hasCashBlockers");
            } else if (branch?.isMain) {
                setStep("chooseMain");
            } else {
                setStep("warning");
            }
        });

        return () => {
            cancelled = true;
        };
    }, [open, storeId, branchId]);

    const handleOpenChange = (nextOpen: boolean) => {
        onOpenChange(nextOpen);
    };

    const goToWarningFromChooseMain = () => {
        if (!selectedNewMain) return;
        setStep("warning");
    };

    const execute = () => {
        const stockResolution: BranchStockResolutionInput | undefined = hasStock
            ? stockChoice === "transfer"
                ? { type: "transfer", destinationBranchId }
                : stockChoice === "discard"
                    ? { type: "discard" }
                    : undefined
            : undefined;

        startTransition(async () => {
            const result = isMain
                ? await transferMainAndDeleteBranchAction(branchId, selectedNewMain, storeId, stockResolution)
                : await deleteBranchAction(branchId, storeId, stockResolution);

            if (result.hasError) {
                toast.error(
                    translateMessageKey(
                        result.message,
                        tGlobal,
                        tGlobal(BRANCH_ERROR_MESSAGES.DELETE_FAILED),
                        result.messageValues
                    )
                );
                return;
            }

            toast.success(isMain ? t("successMainTransferred") : t("success"));
            handleOpenChange(false);
            onDeleted?.();
        });
    };

    const goToNextFromWarning = () => {
        if (!isConfirmed) return;
        if (hasStock) {
            setStep("stock");
        } else {
            execute();
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange} responsive="drawer-mobile">
            <DialogContent size="sm">
                {step === "loading" && (
                    <>
                        {/* Radix asks every DialogContent for a title, also while it only shows the spinner */}
                        <DialogTitle className="sr-only">{t("loadingTitle")}</DialogTitle>
                        <div className="flex items-center justify-center py-10">
                            <Spinner size="md" className="text-muted-foreground" />
                        </div>
                    </>
                )}

                {step === "lastBranch" && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("lastBranchTitle")}</DialogTitle>
                            <DialogDescription>{t("lastBranchDescription")}</DialogDescription>
                        </DialogHeader>
                        <DialogFooter layout="actions">
                            <ActionButton action="done" label={t("close")} onClick={() => handleOpenChange(false)} />
                        </DialogFooter>
                    </>
                )}

                {step === "hasOpenOrders" && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("hasOpenOrdersTitle")}</DialogTitle>
                            <DialogDescription>{t("hasOpenOrdersDescription")}</DialogDescription>
                        </DialogHeader>
                        <DialogFooter layout="actions">
                            <ActionButton action="done" label={t("close")} onClick={() => handleOpenChange(false)} />
                        </DialogFooter>
                    </>
                )}

                {step === "hasCashBlockers" && cashBlockers && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("cashBlockersTitle")}</DialogTitle>
                            <DialogDescription>{t("cashBlockersDescription")}</DialogDescription>
                        </DialogHeader>
                        <DialogBody>
                            <div className="flex flex-col pb-2 space-y-2">
                                {BRANCH_CASH_BLOCKER_ITEMS.filter(({ key }) => cashBlockers[key]).map(({ key, messageKey }) => (
                                    <Item
                                        key={key}
                                        variant="warning"
                                        rounded="md"
                                        padding="sm"
                                        icon={<AlertTriangle />}
                                        iconVariant="warning"
                                        description={t(messageKey)}
                                    />
                                ))}
                            </div>
                        </DialogBody>
                        <DialogFooter layout="actions">
                            <ActionButton action="done" label={t("close")} onClick={() => handleOpenChange(false)} />
                        </DialogFooter>
                    </>
                )}

                {step === "chooseMain" && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("chooseMainTitle")}</DialogTitle>
                            <DialogDescription>{t("chooseMainDescription", { branchName })}</DialogDescription>
                        </DialogHeader>
                        <DialogBody>
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-medium text-muted-foreground">
                                    {t("chooseMainSelectLabel")}
                                </span>
                                <Select value={selectedNewMain} onValueChange={setSelectedNewMain}>
                                    <SelectTrigger>
                                        <SelectValue placeholder={t("chooseMainSelectPlaceholder")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {otherBranches.map((b) => (
                                            <SelectItem key={b.id} value={b.id}>
                                                {b.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </DialogBody>
                        <DialogFooter layout="actions">
                            <CancelButton onClick={() => handleOpenChange(false)} label={t("cancel")} data-footer-align="start" />
                            <ActionButton action="next" label={t("chooseMainContinue")} onClick={goToWarningFromChooseMain} disabled={!selectedNewMain} />
                        </DialogFooter>
                    </>
                )}

                {step === "warning" && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("warningTitle")}</DialogTitle>
                            <DialogDescription>{t("warningDescription", { branchName })}</DialogDescription>
                        </DialogHeader>
                        <DialogBody>
                            <div className="flex flex-col pb-2 space-y-3">
                                <Item
                                    variant="warning"
                                    rounded="md"
                                    padding="sm"
                                    icon={<AlertTriangle />}
                                    iconVariant="warning"
                                    description={t("warningPreserved")}
                                />
                                <BaseCard variant="default" padding="none" rounded="md">
                                    <BaseCardContent className="px-3 py-3 space-y-2">
                                        <label htmlFor="confirm-branch-name" className="text-sm font-medium">
                                            {t("confirmLabel", { branchName })}
                                        </label>
                                        <Input
                                            id="confirm-branch-name"
                                            value={confirmText}
                                            onChange={(e) => setConfirmText(e.target.value)}
                                            placeholder={t("confirmPlaceholder")}
                                            disabled={isPending}
                                            autoComplete="off"
                                        />
                                    </BaseCardContent>
                                </BaseCard>
                                {isConfirmed && (
                                    <Item
                                        animate
                                        variant="destructive"
                                        rounded="md"
                                        padding="sm"
                                        icon={<ShieldAlert />}
                                        iconVariant="destructive"
                                        description={t("dangerConfirm", { branchName })}
                                    />
                                )}
                            </div>
                        </DialogBody>
                        <DialogFooter layout="actions">
                            <CancelButton
                                onClick={() => handleOpenChange(false)}
                                disabled={isPending}
                                label={t("cancel")}
                                iconOnlyOnMobile={isMain}
                                data-footer-align="start"
                            />
                            {isMain && (
                                <ActionButton action="back" label={t("back")} onClick={() => setStep("chooseMain")} disabled={isPending} />
                            )}
                            <ActionButton
                                action={hasStock ? "next" : "delete"}
                                variant="destructive"
                                label={hasStock ? t("continue") : t("confirmDelete")}
                                onClick={goToNextFromWarning}
                                disabled={!isConfirmed}
                                isLoading={isPending}
                            />
                        </DialogFooter>
                    </>
                )}

                {step === "stock" && (
                    <>
                        <DialogHeader>
                            <DialogTitle>{t("stockTitle")}</DialogTitle>
                            <DialogDescription>{t("stockDescription")}</DialogDescription>
                        </DialogHeader>
                        <DialogBody>
                            <div className="flex flex-col pb-2 space-y-2">
                                {stockSummary && (
                                    <BranchStockSummaryStats
                                        {...stockSummary}
                                        subdomain={subdomain}
                                        labels={{
                                            totalUnits: tStockSummary("totalUnits"),
                                            distinctProducts: tStockSummary("distinctProducts"),
                                            lowStockItems: tStockSummary("lowStockItems"),
                                            outOfStockItems: tStockSummary("outOfStockItems"),
                                        }}
                                    />
                                )}
                                <Item
                                    interactive
                                    selected={stockChoice === "transfer"}
                                    rounded="md"
                                    padding="sm"
                                    icon={<ArrowRightLeft />}
                                    iconVariant="default"
                                    label={t("stockTransferOption")}
                                    description={t("stockTransferOptionDescription")}
                                    onClick={() => setStockChoice("transfer")}
                                />
                                {stockChoice === "transfer" && (
                                    <div className="flex flex-col gap-2 pl-1">
                                        <span className="text-xs font-medium text-muted-foreground">
                                            {t("stockTransferSelectLabel")}
                                        </span>
                                        <Select value={destinationBranchId} onValueChange={setDestinationBranchId}>
                                            <SelectTrigger>
                                                <SelectValue placeholder={t("stockTransferSelectPlaceholder")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {otherBranches.map((b) => (
                                                    <SelectItem key={b.id} value={b.id}>
                                                        {b.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                <Item
                                    interactive
                                    selected={stockChoice === "discard"}
                                    rounded="md"
                                    padding="sm"
                                    icon={<Trash2 />}
                                    iconVariant="destructive"
                                    label={t("stockDiscardOption")}
                                    description={t("stockDiscardOptionDescription")}
                                    onClick={() => setStockChoice("discard")}
                                />
                                {stockChoice === "discard" && (
                                    <Item
                                        animate
                                        variant="destructive"
                                        rounded="md"
                                        padding="sm"
                                        icon={<ShieldAlert />}
                                        iconVariant="destructive"
                                        description={t("stockDiscardWarning")}
                                    />
                                )}
                            </div>
                        </DialogBody>
                        <DialogFooter layout="actions">
                            <CancelButton
                                onClick={() => handleOpenChange(false)}
                                disabled={isPending}
                                label={t("cancel")}
                                iconOnlyOnMobile
                                data-footer-align="start"
                            />
                            <ActionButton action="back" label={t("back")} onClick={() => setStep("warning")} disabled={isPending} />
                            <ActionButton
                                action="delete"
                                label={t("confirmDelete")}
                                onClick={execute}
                                disabled={!stockChoice || (stockChoice === "transfer" && !destinationBranchId)}
                                isLoading={isPending}
                            />
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
