"use client";

import { OrderPaymentMethod, SurchargeType } from "@prisma/client";
import { AlertTriangle, Store } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { DialogFormFooter } from "@/features/global/components/dialog/dialog-form-footer";
import { InputField, SwitchField } from "@/features/global/components/form";
import { Item } from "@/features/global/components/item/item";
import { MediaGrid } from "@/features/global/components/media/gallery/media-grid";
import { MediaUploadZone } from "@/features/global/components/media/gallery/media-upload-zone";
import { Text } from "@/features/global/components/typography/text/text";
import { useMediaManager } from "@/features/global/hooks/media/use-media-manager";
import { MEDIA_CONFIGS, type MediaItem } from "@/features/global/types/media.types";
import { AdvancedPaymentSection } from "@/features/stores/components/create-branch-form/advanced-payment-section";
import { CardBrandSelector } from "@/features/stores/components/create-branch-form/card-brand-selector";
import { PaymentCollectionDataFields } from "@/features/stores/components/create-branch-form/payment-collection-data-fields";
import { PosVisibilitySection } from "@/features/stores/components/create-branch-form/pos-visibility-section";
import type {
    BranchPaymentMethodConfig,
    PaymentMethodConfigDialogProps,
} from "@/features/stores/types/branch-payment-methods.types";
import { getMissingCollectionData } from "@/features/stores/utils/branch-payment-methods.utils";

export function PaymentMethodConfigDialog({
    open,
    config,
    isMpConnected,
    onSave,
    onClose,
}: PaymentMethodConfigDialogProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");
    const tGlobal = useTranslations("global.actions");
    const tRoot = useTranslations();
    const locale = useLocale();
    const { subdomain } = useParams<{ subdomain?: string }>();

    const [draft, setDraft] = useState<BranchPaymentMethodConfig>(config);

    // Re-initialize draft whenever the dialog opens with a (potentially different) config.
    useEffect(() => {
        if (open) setDraft(config);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const handleChange = (patch: Partial<BranchPaymentMethodConfig>) => {
        setDraft((prev) => ({ ...prev, ...patch }));
    };

    // Can't confirm an enabled method that can't be charged (M21) — same rule as the server
    const missing = draft.isEnabled ? getMissingCollectionData(draft, { isMpConnected }) : null;

    const handleSave = () => {
        if (missing) return;
        onSave(draft);
        onClose();
    };

    const handleCancel = () => {
        onClose();
    };

    const isCustom = !!config.customKey;
    const isPercentage = draft.surchargeType === SurchargeType.PERCENTAGE;

    // Derive display name: custom label > translated OTHER > translated method name.
    const methodName = isCustom
        ? (config.label || t("methods.OTHER"))
        : t(`methods.${config.method}`);

    // QR upload — only for MERCADOPAGO, not custom methods
    const showQrUpload = !isCustom && config.method === OrderPaymentMethod.MERCADOPAGO;

    // Build initialItems from existing qrImageUrl when the dialog opens
    const qrInitialItems = useMemo<MediaItem[]>(() => {
        if (!config.qrImageUrl) return [];
        return [
            {
                id: 'existing-qr',
                url: config.qrImageUrl,
                position: 0,
                isPrimary: true,
                status: 'uploaded',
            },
        ];
    // Re-compute when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    // Use method name as stable entity ID (one QR per MERCADOPAGO method per branch)
    const qrManager = useMediaManager({
        mediaConfig: MEDIA_CONFIGS['payment-qr'],
        entityId: config.method.toLowerCase(),
        maxItems: 1,
        enableCamera: false,
        enableEditor: false,
        initialItems: qrInitialItems,
    });

    // Sync QR manager items → draft.qrImageUrl
    useEffect(() => {
        const uploadedUrl = qrManager.items.find((i) => i.status === 'uploaded')?.url ?? null;
        handleChange({ qrImageUrl: uploadedUrl });
         
    }, [qrManager.items]);

    return (
        <Dialog
            responsive="drawer-mobile"
            open={open}
            onOpenChange={(isOpen) => { if (!isOpen) handleCancel(); }}
        >
            <DialogContent size="md">
                <DialogHeader>
                    <DialogTitle>{methodName}</DialogTitle>
                    <DialogDescription>{t("configDialogDescription")}</DialogDescription>
                </DialogHeader>

                {/* Scrollable config body */}
                <div className="overflow-y-auto py-4 space-y-4 max-lg:px-4">
                    {missing && (
                        <Item
                            layout="horizontal"
                            size="sm"
                            padding="sm"
                            rounded="none"
                            iconRounded="none"
                            variant="warning"
                            icon={<AlertTriangle className="h-4 w-4" />}
                            iconVariant="warning"
                            description={tRoot(missing)}
                            role="alert"
                            data-testid="config-dialog-missing-data"
                        />
                    )}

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

                    {/* 2b. Mercado Pago without the store's connection (M21) */}
                    {showQrUpload && isMpConnected === false && (
                        <BaseSurface variant="warning" padding="sm" rounded="none" className="flex items-start gap-2 text-xs" data-testid="mp-not-connected-notice">
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-yellow-600 dark:text-yellow-400" />
                            <div className="flex flex-col gap-1">
                                <span>{t("warnings.mpNotConnected")}</span>
                                {subdomain && (
                                    <Button asChild variant="link" size="xs" className="h-auto self-start p-0">
                                        <Link href={`/${locale}/stores/${subdomain}/settings/payments`}>
                                            {t("warnings.connectMp")}
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        </BaseSurface>
                    )}

                    {/* 3a. Card brand selector — CARD method only, not custom */}
                    {!isCustom && config.method === OrderPaymentMethod.CARD && (
                        <CardBrandSelector
                            selected={draft.cardBrands}
                            onChange={(brands) =>
                                handleChange({ cardBrands: brands.length ? brands : null })
                            }
                        />
                    )}

                    {/* 3b. QR upload — MERCADOPAGO method only, not custom */}
                    {showQrUpload && (
                        <div className="space-y-2">
                            <Text size="xs" tone="inherit" weight="medium">{t("qrUpload.sectionLabel")}</Text>
                            {qrManager.items.length > 0 ? (
                                <MediaGrid
                                    items={qrManager.items}
                                    onRemove={qrManager.removeItem}
                                    columns={1}
                                />
                            ) : (
                                <MediaUploadZone
                                    onFilesSelected={qrManager.addFiles}
                                    accept={MEDIA_CONFIGS['payment-qr'].accept}
                                    multiple={false}
                                    maxItems={1}
                                    currentCount={qrManager.items.length}
                                />
                            )}
                        </div>
                    )}

                    {/* 4. Advanced: surcharge + internal note */}
                    <AdvancedPaymentSection
                        config={draft}
                        onChange={handleChange}
                        isPercentage={isPercentage}
                    />

                    {/* 5. POS visibility toggles */}
                    <PosVisibilitySection
                        method={config.method}
                        config={draft}
                        onChange={handleChange}
                    />

                    {/* 6. Online store visibility (showInStorefront) — read by the storefront checkout and its server check */}
                    <Item
                        variant="outline"
                        rounded="none"
                        padding="sm"
                        size="sm"
                        icon={<Store />}
                        iconRounded="none"
                        iconSize="md"
                        iconVariant="primary"
                        label={t("storefrontVisibility.label")}
                        description={t("storefrontVisibility.description")}
                        suffix={
                            <SwitchField
                                hideLabel
                                label={t("storefrontVisibility.label")}
                                checked={draft.showInStorefront ?? true}
                                onCheckedChange={(checked) => handleChange({ showInStorefront: checked })}
                            />
                        }
                    />
                </div>

                <DialogFormFooter
                  submit="confirm"
                  submitLabel={tGlobal("confirm")}
                  onSubmit={handleSave}
                  submitDisabled={!!missing}
                  cancelLabel={tGlobal("cancel")}
                  onCancel={handleCancel}
                />
            </DialogContent>
        </Dialog>
    );
}
