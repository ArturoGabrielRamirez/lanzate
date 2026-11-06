"use client";

import { OrderPaymentMethod, SurchargeType } from "@prisma/client";
import { AlertTriangle, Store } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { CancelButton } from "@/features/global/components/button/cancel-button";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { InputField } from "@/features/global/components/form";
import { Item } from "@/features/global/components/item/item";
import { MediaGrid } from "@/features/global/components/media/gallery/media-grid";
import { MediaUploadZone } from "@/features/global/components/media/gallery/media-upload-zone";
import { useMediaManager } from "@/features/global/hooks/media/use-media-manager";
import { MEDIA_CONFIGS, type MediaItem } from "@/features/global/types/media.types";
import { buttonVariants } from "@/features/shadcn/components/ui/button";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { cn } from "@/features/shadcn/utils/cn";
import { AdvancedPaymentSection } from "@/features/stores/components/create-branch-form/advanced-payment-section";
import { CardBrandSelector } from "@/features/stores/components/create-branch-form/card-brand-selector";
import { PaymentCollectionDataFields } from "@/features/stores/components/create-branch-form/payment-collection-data-fields";
import { PosVisibilitySection } from "@/features/stores/components/create-branch-form/pos-visibility-section";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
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
    const methodKey = isCustom ? OrderPaymentMethod.OTHER : config.method;
    const { Icon, className: iconClassName } = METHOD_META[methodKey];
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

                    {/* 2b. Mercado Pago without the store's connection (M21) */}
                    {showQrUpload && isMpConnected === false && (
                        <BaseSurface variant="warning" padding="sm" rounded="none" className="flex items-start gap-2 text-xs" data-testid="mp-not-connected-notice">
                            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-yellow-600 dark:text-yellow-400" />
                            <div className="flex flex-col gap-1">
                                <span>{t("warnings.mpNotConnected")}</span>
                                {subdomain && (
                                    <Link
                                        href={`/${locale}/stores/${subdomain}/settings/payments/mp-account`}
                                        className={cn(buttonVariants({ variant: "link", size: "xs" }), "h-auto self-start p-0")}
                                    >
                                        {t("warnings.connectMp")}
                                    </Link>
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
                            <p className="text-sm font-medium">{t("qrUpload.sectionLabel")}</p>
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
                        variant="ghost"
                        rounded="md"
                        padding="md"
                        size="sm"
                        icon={<Store />}
                        iconVariant="primary"
                        label={t("storefrontVisibility.label")}
                        description={t("storefrontVisibility.description")}
                        suffix={
                            <Switch
                                checked={draft.showInStorefront ?? true}
                                onCheckedChange={(checked) => handleChange({ showInStorefront: checked })}
                                data-testid="toggle-show-in-storefront"
                            />
                        }
                    />
                </div>

                <DialogFooter>
                    {missing && (
                        <p className="mr-auto self-center text-xs text-destructive" data-testid="config-dialog-missing-data">
                            {tRoot(missing)}
                        </p>
                    )}
                    <CancelButton
                        onClick={handleCancel}
                        type="button"
                        label={tGlobal("cancel")}
                    />
                    <Button variant="default" onClick={handleSave} type="button" disabled={!!missing}>
                        {tGlobal("confirm")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
