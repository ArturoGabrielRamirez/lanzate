import { Clock, CreditCard, Edit, ImageIcon, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { getMainBranchSetupStatusAction } from '@/features/stores/actions/get-main-branch-setup-status.action';
import { EditBranchForm } from '@/features/stores/components/edit-branch-form';
import { EditStoreImagesButton } from '@/features/stores/components/edit-store-images-button';
import type { BranchSetupChecklistProps, ChecklistItemConfig } from '@/features/stores/types/branch-setup.types';

/**
 * BranchSetupChecklist
 *
 * Server component that shows incomplete main branch setup items on the
 * store dashboard. Fetches setup status and renders a checklist with CTA
 * buttons that open EditBranchForm at the relevant step.
 *
 * Returns null when all flags are true (setup is complete).
 */
export async function BranchSetupChecklist({ storeId }: BranchSetupChecklistProps) {
    const t = await getTranslations('store.branchSetup');

    const result = await getMainBranchSetupStatusAction(storeId);

    if (result.hasError || !result.payload) {
        return null;
    }

    const {
        branchId,
        hasContact,
        hasAddress,
        hasOpeningHours,
        hasImages,
        hasPaymentMethods,
        logoUrl,
        coverImage,
    } = result.payload;

    if (hasContact && hasAddress && hasOpeningHours && hasImages && hasPaymentMethods) {
        return null;
    }

    const items: ChecklistItemConfig[] = [];

    if (!hasContact) {
        items.push({
            icon: Phone,
            label: t('items.contact.label'),
            description: t('items.contact.description'),
            step: 2,
        });
    }

    if (!hasAddress) {
        items.push({
            icon: MapPin,
            label: t('items.address.label'),
            description: t('items.address.description'),
            step: 3,
        });
    }

    if (!hasOpeningHours) {
        items.push({
            icon: Clock,
            label: t('items.openingHours.label'),
            description: t('items.openingHours.description'),
            step: 5,
        });
    }

    if (!hasPaymentMethods) {
        items.push({
            icon: CreditCard,
            label: t('items.paymentMethods.label'),
            description: t('items.paymentMethods.description'),
            step: 6,
        });
    }

    const ctaLabel = t('items.cta');

    return (
        <BaseCard variant="default" padding="sm" rounded="md" grainy>
            <BaseCardHeader
                title={t('title')}
                description={t('description')}
            />
            <BaseCardContent className="flex flex-col gap-2">
                {!hasImages && (
                    <Item
                        layout="horizontal"
                        size="md"
                        padding="sm"
                        variant="secondary"
                        rounded="md"
                        icon={<ImageIcon />}
                        iconVariant="muted"
                        label={t('items.images.label')}
                        description={t('items.images.description')}
                        suffix={
                            <div className="flex flex-col gap-1 sm:flex-row sm:gap-2">
                                <EditStoreImagesButton
                                    storeId={storeId}
                                    mediaType="logo"
                                    currentImageUrl={logoUrl}
                                    trigger={
                                        <Button size="sm" variant="outline">
                                            {t('items.images.logoBtn')}
                                        </Button>
                                    }
                                />
                                <EditStoreImagesButton
                                    storeId={storeId}
                                    mediaType="cover"
                                    currentImageUrl={coverImage}
                                    trigger={
                                        <Button size="sm" variant="default">
                                            {t('items.images.coverBtn')}
                                        </Button>
                                    }
                                />
                            </div>
                        }
                    />
                )}
                {items.map((item) => (
                    <Item
                        key={item.step}
                        layout="horizontal"
                        size="md"
                        padding="sm"
                        variant="info"
                        rounded="md"
                        icon={<item.icon />}
                        iconVariant="info"
                        label={item.label}
                        description={(
                            <Typography className='line-clamp-2' variant='muted'>{item.description}</Typography>
                        )}
                        suffix={
                            <EditBranchForm
                                branchId={branchId}
                                storeId={storeId}
                                initialStep={item.step}
                                trigger={
                                    <Button size="lg" variant="default">
                                        <span><Edit /></span>
                                        <span className='hidden md:inline'>{ctaLabel}</span>
                                    </Button>
                                }
                            />
                        }
                    />
                ))}
            </BaseCardContent>
        </BaseCard>
    );
}
