import { getTranslations } from 'next-intl/server';
import { Phone, MapPin, Clock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from '@/features/shadcn/components/ui/card';
import { Button } from '@/features/global/components/button/button';
import { EditBranchForm } from '@/features/stores/components/edit-branch-form';
import { getMainBranchSetupStatusAction } from '@/features/stores/actions/get-main-branch-setup-status.action';

/**
 * Props for the BranchSetupChecklist server component.
 */
interface BranchSetupChecklistProps {
    storeId: string;
}

/**
 * Describes a single setup checklist item to be rendered.
 */
interface ChecklistItemConfig {
    icon: LucideIcon;
    label: string;
    description: string;
    step: number;
}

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
    const tCreate = await getTranslations('store.create.form.fields');

    const result = await getMainBranchSetupStatusAction(storeId);

    if (result.hasError || !result.payload) {
        return null;
    }

    const { branchId, hasContact, hasAddress, hasOpeningHours } = result.payload;

    // Hide the checklist entirely when setup is complete
    if (hasContact && hasAddress && hasOpeningHours) {
        return null;
    }

    // Build the list of items to display — order: contact, address, opening hours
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
        <Card className="py-4">
            <CardHeader className="pb-2 px-4 gap-0.5">
                <CardTitle className="text-base">{t('title')}</CardTitle>
                <CardDescription>{t('description')}</CardDescription>
            </CardHeader>

            <CardContent className="px-4 pt-2">
                <ul className="flex flex-col divide-y divide-border">
                    {items.map((item) => (
                        <li
                            key={item.step}
                            className="flex items-center gap-3 py-3"
                        >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                                <item.icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                            </span>

                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium leading-none">{item.label}</p>
                                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                            </div>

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
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
