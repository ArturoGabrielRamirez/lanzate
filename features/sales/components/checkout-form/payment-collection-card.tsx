"use client";

import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

import { CopyButton } from "@/features/global/components/button/copy-button";
import type { PaymentCollectionCardProps } from "@/features/sales/types/checkout-form.types";

/**
 * PaymentCollectionCard
 *
 * Inline card rendered below TRANSFER or MERCADOPAGO payment rows in the POS checkout.
 * Shows alias, CBU, bank, accountHolder (TRANSFER) or aliasMp, paymentLink (MERCADOPAGO)
 * with copy buttons for each field.
 *
 * Renders nothing when:
 * - isVisible is false (hidden by the top-level toggle)
 * - No relevant fields are populated for the given method
 */
export function PaymentCollectionCard({
    method,
    data,
    isVisible,
}: PaymentCollectionCardProps) {
    const t = useTranslations("store.sales.pos.checkout.collectionCard");

    if (!isVisible || !data) return null;

    if (method === "TRANSFER") {
        const hasAny = !!(data.alias || data.cbu || data.bank || data.accountHolder);
        if (!hasAny) return null;

        return (
            <div
                className="mt-1.5 rounded-md border bg-muted/30 p-2.5 space-y-1.5 text-xs"
                data-testid="payment-collection-card-transfer"
            >
                {data.alias && (
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <span className="text-muted-foreground">{t("alias")}: </span>
                            <span className="font-medium">{data.alias}</span>
                        </div>
                        <CopyButton
                            value={data.alias}
                            toastMessage={t("copied")}
                            aria-label={t("copy")}
                        />
                    </div>
                )}
                {data.cbu && (
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <span className="text-muted-foreground">{t("cbu")}: </span>
                            <span className="font-mono font-medium">{data.cbu}</span>
                        </div>
                        <CopyButton
                            value={data.cbu}
                            toastMessage={t("copied")}
                            aria-label={t("copy")}
                        />
                    </div>
                )}
                {data.bank && (
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <span className="text-muted-foreground">{t("bank")}: </span>
                            <span className="font-medium">{data.bank}</span>
                        </div>
                        <CopyButton
                            value={data.bank}
                            toastMessage={t("copied")}
                            aria-label={t("copy")}
                        />
                    </div>
                )}
                {data.accountHolder && (
                    <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <span className="text-muted-foreground">{t("accountHolder")}: </span>
                            <span className="font-medium">{data.accountHolder}</span>
                        </div>
                        <CopyButton
                            value={data.accountHolder}
                            toastMessage={t("copied")}
                            aria-label={t("copy")}
                        />
                    </div>
                )}
            </div>
        );
    }

    // MERCADOPAGO
    const hasAny = !!(data.aliasMp || data.paymentLink);
    if (!hasAny) return null;

    return (
        <div
            className="mt-1.5 rounded-md border bg-muted/30 p-2.5 space-y-1.5 text-xs"
            data-testid="payment-collection-card-mercadopago"
        >
            {data.aliasMp && (
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <span className="text-muted-foreground">{t("aliasMp")}: </span>
                        <span className="font-medium">{data.aliasMp}</span>
                    </div>
                    <CopyButton
                        value={data.aliasMp}
                        toastMessage={t("copied")}
                        aria-label={t("copy")}
                    />
                </div>
            )}
            {data.paymentLink && (
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 truncate">
                        <span className="text-muted-foreground">{t("paymentLink")}: </span>
                        <span className="font-medium truncate">{data.paymentLink}</span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                        <CopyButton
                            value={data.paymentLink}
                            toastMessage={t("copied")}
                            aria-label={t("copy")}
                        />
                        <a
                            href={data.paymentLink}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={t("openLink")}
                            className="inline-flex items-center justify-center h-7 w-7 rounded-md hover:bg-accent transition-colors"
                        >
                            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
}
