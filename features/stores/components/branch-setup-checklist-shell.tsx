'use client';

import { ChevronDown } from 'lucide-react';
import { useState, useEffect } from 'react';

import {
    BaseCard,
    BaseCardContent,
    BaseCardExpandable,
    BaseCardFooter,
    BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { cn } from '@/features/shadcn/utils/cn';
import { BRANCH_SETUP_CHECKLIST_DISMISSED_KEY } from '@/features/stores/constants';
import type { BranchSetupChecklistShellProps } from '@/features/stores/types/components';

export function BranchSetupChecklistShell({
    title,
    description,
    labels,
    children,
}: BranchSetupChecklistShellProps) {
    const [dismissed, setDismissed] = useState(false);
    const [expanded, setExpanded] = useState(true);

    useEffect(() => {
        setDismissed(!!localStorage.getItem(BRANCH_SETUP_CHECKLIST_DISMISSED_KEY));
    }, []);

    if (dismissed) return null;

    const handleDismiss = () => {
        localStorage.setItem(BRANCH_SETUP_CHECKLIST_DISMISSED_KEY, '1');
        setDismissed(true);
    };


    return (
        <BaseCard
            variant="default"
            padding="sm"
            rounded="md"
            grainy
            divided
            expandable
            expanded={expanded}
            onExpandedChange={setExpanded}
        >
            <BaseCardHeader
                title={title}
                description={description}
            />
            <BaseCardExpandable>
                <BaseCardContent className="flex flex-col gap-2">
                    {children}
                </BaseCardContent>
            </BaseCardExpandable>
            <BaseCardFooter align="between">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpanded((prev) => !prev)}
                    startIcon={
                        <ChevronDown
                            className={cn(
                                'transition-transform duration-200',
                                expanded && 'rotate-180',
                            )}
                        />
                    }
                >
                    {expanded ? labels.minimize : labels.expand}
                </Button>
                <Button variant="destructive" size="sm" onClick={handleDismiss}>
                    {labels.dismiss}
                </Button>
            </BaseCardFooter>
        </BaseCard>
    );
}
