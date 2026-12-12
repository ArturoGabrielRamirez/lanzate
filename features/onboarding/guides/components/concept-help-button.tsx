'use client';

import { CircleHelp } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { ConceptExplainer } from '@/features/onboarding/guides/components/concept-explainer';
import { ProductModelExplainer } from '@/features/onboarding/guides/components/product-model-explainer';
import type { ConceptHelpPanelProps, ConceptHelpToggleProps } from '@/features/onboarding/guides/types/guides.types';
import { CollapsibleContent, CollapsibleTrigger } from '@/features/shadcn/components/ui/collapsible';

/**
 * The "?" that keeps a concept explanation available after its first-time guide is gone. It is a
 * pair that lives inside a `Collapsible`: this icon button (the trigger) and `ConceptHelpPanel`
 * (the content), which opens inline, right where the caller puts it.
 *
 * It is NOT a floating popover on purpose: it is used inside dialogs, where a popover rendered in
 * place is positioned against the dialog's `transform` and clipped by its `overflow-hidden`
 * (it came out shifted and cut), and a portaled one would sit outside the dialog's focus trap.
 * An inline panel also has no layer of its own, so Esc is not handled by it: a form that goes back a
 * step with Esc (the create product dialog) owns the open state and closes just the panel first.
 */
export function ConceptHelpToggle({ label }: ConceptHelpToggleProps) {
  return (
    <CollapsibleTrigger asChild>
      <Button type="button" variant="ghost" size="icon-xs" aria-label={label}>
        <CircleHelp />
      </Button>
    </CollapsibleTrigger>
  );
}

/** The explanation the `ConceptHelpToggle` opens: one diagram, or the two tabs of product vs variant. */
export function ConceptHelpPanel({ variant }: ConceptHelpPanelProps) {
  return (
    <CollapsibleContent>
      <div className="max-h-[30dvh] min-w-0 overflow-y-auto pt-1">
        {variant === 'productModel' ? <ProductModelExplainer /> : <ConceptExplainer variant={variant} size="compact" />}
      </div>
    </CollapsibleContent>
  );
}
