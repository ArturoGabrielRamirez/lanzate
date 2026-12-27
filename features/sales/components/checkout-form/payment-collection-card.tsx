"use client";

import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { SiWhatsapp } from "react-icons/si";

import { Button } from "@/features/global/components/button/button";
import { CopyButton } from "@/features/global/components/button/copy-button";
import { Text } from "@/features/global/components/typography/text/text";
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
 * - posConfig.showCard is false (per-method POS visibility toggle)
 * - No relevant fields are populated for the given method
 */
export function PaymentCollectionCard({
    method,
    data,
    isVisible,
    posConfig,
    amount,
}: PaymentCollectionCardProps) {
    const t = useTranslations("store.sales.pos.checkout.collectionCard");

    if (!isVisible || !data || !posConfig.showCard) return null;

    if (method === "TRANSFER") {
        const hasAny = !!(data.alias || data.cbu || data.bank || data.accountHolder);
        if (!hasAny) return null;

        // Build WhatsApp message from non-empty fields
        const waHeaderLines: string[] = [];
        if (amount != null) waHeaderLines.push(`${t("waAmount")}: $${amount.toFixed(2)}`);
        const waDataLines: string[] = [];
        if (data.alias) waDataLines.push(`Alias: ${data.alias}`);
        if (data.cbu) waDataLines.push(`CBU: ${data.cbu}`);
        if (data.bank) waDataLines.push(`Banco: ${data.bank}`);
        if (data.accountHolder) waDataLines.push(`Titular: ${data.accountHolder}`);
        if (data.cuit) waDataLines.push(`CUIT: ${data.cuit}`);
        const waSections = [...waHeaderLines, ...(waHeaderLines.length && waDataLines.length ? [''] : []), ...waDataLines];
        const waUrl = `https://wa.me/?text=${encodeURIComponent(waSections.join('\n'))}`;
        const showWhatsApp = posConfig.showShareButtons && waSections.length > 0;

        return (
            <div
                className="mt-1.5 rounded-[4px] border bg-muted/30 p-2.5 space-y-1.5 text-xs"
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
                            <Text as="span" size="inherit" mono tone="inherit" weight="medium">{data.cbu}</Text>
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

                {/* WhatsApp share button */}
                {showWhatsApp && (
                    <div className="pt-1">
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                        >
                            <a
                                href={waUrl}
                                target="_blank"
                                rel="noreferrer"
                                data-testid="whatsapp-share-button"
                            >
                                <SiWhatsapp className="text-green-500" />
                                {t("shareWhatsApp")}
                            </a>
                        </Button>
                    </div>
                )}
            </div>
        );
    }

    // MERCADOPAGO
    const hasAny = !!(data.aliasMp || data.paymentLink);
    if (!hasAny && !data.qrImageUrl) return null;

    // Build WhatsApp message for MERCADOPAGO
    const mpWaHeaderLines: string[] = [];
    if (amount != null) mpWaHeaderLines.push(`${t("waAmount")}: $${amount.toFixed(2)}`);
    const mpWaDataLines: string[] = [];
    if (data.aliasMp) mpWaDataLines.push(`Alias MP: ${data.aliasMp}`);
    if (data.paymentLink) mpWaDataLines.push(`Link de pago: ${data.paymentLink}`);
    const mpWaSections = [...mpWaHeaderLines, ...(mpWaHeaderLines.length && mpWaDataLines.length ? [''] : []), ...mpWaDataLines];
    const mpWaUrl = `https://wa.me/?text=${encodeURIComponent(mpWaSections.join('\n'))}`;
    const showMpWhatsApp = posConfig.showShareButtons && mpWaSections.length > 0;
    const showQr = posConfig.showQr && !!data.qrImageUrl;

    return (
        <div
            className="mt-1.5 rounded-[4px] border bg-muted/30 p-2.5 space-y-1.5 text-xs"
            data-testid="payment-collection-card-mercadopago"
        >
            {/* QR image block — above alias/paymentLink rows */}
            {showQr && (
                <div className="flex flex-col items-center gap-1 pb-1" data-testid="qr-image-block">
                    <Text size="inherit" tone="muted">{t("qrScanLabel")}</Text>
                    <img
                        src={data.qrImageUrl!}
                        alt="QR MercadoPago"
                        className="max-w-[200px] max-h-[200px] object-contain"
                    />
                </div>
            )}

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
                            className="inline-flex items-center justify-center h-7 w-7 rounded-[4px] hover:bg-accent transition-colors"
                        >
                            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                        </a>
                    </div>
                </div>
            )}

            {/* WhatsApp share button */}
            {showMpWhatsApp && (
                <div className="pt-1">
                    <Button
                        variant="outline"
                        size="sm"
                        asChild
                    >
                        <a
                            href={mpWaUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5"
                            data-testid="whatsapp-share-button"
                        >
                            <SiWhatsapp className="size-3.5 text-green-500" />
                            {t("shareWhatsApp")}
                        </a>
                    </Button>
                </div>
            )}
        </div>
    );
}
