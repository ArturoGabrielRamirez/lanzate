'use client'

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/features/shadcn/components/ui/collapsible'

/**
 * Section of the public store that opens and closes (a filter group). It paints nothing of its
 * own: the caller styles the trigger with the store's variables. It exists so the store imports
 * all of its pieces from `components/ui/`.
 */
const StorefrontCollapsible = Collapsible
const StorefrontCollapsibleTrigger = CollapsibleTrigger
const StorefrontCollapsibleContent = CollapsibleContent

export { StorefrontCollapsible, StorefrontCollapsibleContent, StorefrontCollapsibleTrigger }
