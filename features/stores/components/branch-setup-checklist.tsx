import { Clock, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';
import { Button } from '@/features/global/components/button/button';
import { getMainBranchSetupStatusAction } from '@/features/stores/actions/get-main-branch-setup-status.action';
import { EditBranchForm } from '@/features/stores/components/edit-branch-form';
import type { BranchSetupChecklistProps, ChecklistItemConfig } from '@/features/stores/types/branch-setup.types';

/**
 * BranchSetupChecklist
 *
 * Server component that shows incomplete main branch setup items on the
 * store dashboard. Fetches setup status and renders a checklist with CTA
 * buttons that open EditBranchForm at the relevant step.
 *
 * Returns null when all three flags are true (setup is complete).
 */
export async function BranchSetupChecklist({ storeId }: BranchSetupChecklistProps) {
    const t = await getTranslations('store.branchSetup');

    const result = await getMainBranchSetupStatusAction(storeId);

    if (result.hasError || !result.payload) {
        return null;
    }

    const { branchId, hasContact, hasAddress, hasOpeningHours } = result.payload;

    if (hasContact && hasAddress && hasOpeningHours) {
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

    const ctaLabel = t('items.cta');

    return (
        <BaseCard variant="default" padding="none" rounded="xl">
            <BaseCardHeader
                title={t('title')}
                description={t('description')}
                className="px-4 pt-4 pb-2"
            />
            <BaseCardContent className="px-2 pb-2">
                {items.map((item) => (
                    <Item
                        key={item.step}
                        layout="horizontal"
                        size="md"
                        padding="sm"
                        icon={<item.icon className="h-4 w-4" />}
                        iconVariant="muted"
                        label={item.label}
                        description={item.description}
                        suffix={
                            <EditBranchForm
                                branchId={branchId}
                                storeId={storeId}
                                initialStep={item.step}
                                trigger={
                                    <Button size="sm" variant="outline">
                                        {ctaLabel}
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
