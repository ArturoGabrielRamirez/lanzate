'use client';

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { SwitchField } from '@/features/global/components/form';
import type { AlertCardProps } from '@/features/stores/types/components';

export function AlertCard({
    icon, title, isPending, toggleLabel, toggleDesc,
    toggleChecked, onToggle, masterDisabled, children,
}: AlertCardProps) {
    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={title}
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        {icon}
                    </span>
                }
            />
            <BaseCardContent className="pt-0 flex flex-col gap-4">
                <SwitchField
                    label={toggleLabel}
                    description={toggleDesc}
                    checked={toggleChecked}
                    onCheckedChange={onToggle}
                    disabled={isPending || masterDisabled}
                />
                {toggleChecked && !masterDisabled && (
                    <div className="border-t pt-3 flex flex-col gap-3">
                        {children}
                    </div>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}
