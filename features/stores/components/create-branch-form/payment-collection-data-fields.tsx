"use client";

import { OrderPaymentMethod } from "@prisma/client";
import { useTranslations } from "next-intl";

import { InputField } from "@/features/global/components/form";
import { Text } from "@/features/global/components/typography/text/text";
import type { PaymentCollectionDataFieldsProps } from "@/features/stores/types/branch-payment-methods.types";

/**
 * PaymentCollectionDataFields
 *
 * Renders the "Datos de cobro" block for TRANSFER and MERCADOPAGO methods.
 * Returns null for all other methods (CASH, CARD, ACCOUNT, custom OTHER).
 */
export function PaymentCollectionDataFields({
    method,
    config,
    onChange,
}: PaymentCollectionDataFieldsProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods.collectionData");

    if (method !== OrderPaymentMethod.TRANSFER && method !== OrderPaymentMethod.MERCADOPAGO) {
        return null;
    }

    if (method === OrderPaymentMethod.TRANSFER) {
        return (
            <div className="space-y-2">
                <Text size="caption" weight="medium">{t("title")}</Text>
                <InputField
                    label={t("alias.label")}
                    value={config.alias ?? ""}
                    onChange={(e) => onChange({ alias: e.target.value || undefined })}
                    placeholder={t("alias.placeholder")}
                    maxLength={60}
                />
                <InputField
                    label={t("cbu.label")}
                    value={config.cbu ?? ""}
                    onChange={(e) => onChange({ cbu: e.target.value || undefined })}
                    placeholder={t("cbu.placeholder")}
                    maxLength={22}
                    inputClassName="font-mono"
                />
                <InputField
                    label={t("bank.label")}
                    value={config.bank ?? ""}
                    onChange={(e) => onChange({ bank: e.target.value || undefined })}
                    placeholder={t("bank.placeholder")}
                    maxLength={80}
                />
                <InputField
                    label={t("accountHolder.label")}
                    value={config.accountHolder ?? ""}
                    onChange={(e) => onChange({ accountHolder: e.target.value || undefined })}
                    placeholder={t("accountHolder.placeholder")}
                    maxLength={100}
                />
                <InputField
                    label={t("cuit.label")}
                    value={config.cuit ?? ""}
                    onChange={(e) => onChange({ cuit: e.target.value || undefined })}
                    placeholder={t("cuit.placeholder")}
                    maxLength={13}
                />
            </div>
        );
    }

    // MERCADOPAGO
    return (
        <div className="space-y-2">
            <Text size="caption" weight="medium">{t("title")}</Text>
            <InputField
                label={t("aliasMp.label")}
                value={config.aliasMp ?? ""}
                onChange={(e) => onChange({ aliasMp: e.target.value || undefined })}
                placeholder={t("aliasMp.placeholder")}
                maxLength={60}
            />
            <InputField
                label={t("paymentLink.label")}
                value={config.paymentLink ?? ""}
                onChange={(e) => onChange({ paymentLink: e.target.value || undefined })}
                placeholder={t("paymentLink.placeholder")}
                maxLength={500}
                type="url"
            />
        </div>
    );
}
