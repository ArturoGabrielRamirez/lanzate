'use client';

import { CircleHelp } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer';
import { ConceptExplainer } from '@/features/onboarding/guides/components/concept-explainer';
import type { ConceptHelpButtonProps } from '@/features/onboarding/guides/types/guides.types';

/**
 * The "?" that keeps a concept explanation available after its first-time guide is gone: an icon
 * button that opens the compact diagram (a popover on desktop, a bottom sheet on phones).
 * The panel renders in place (`portal={false}`) because it is used inside dialogs.
 */
export function ConceptHelpButton({ variant, label }: ConceptHelpButtonProps) {
  return (
    <PopoverDrawer
      portal={false}
      align="end"
      title={label}
      trigger={
        <Button type="button" variant="ghost" size="icon-xs" aria-label={label}>
          <CircleHelp />
        </Button>
      }
    >
      <ConceptExplainer variant={variant} size="compact" />
    </PopoverDrawer>
  );
}
