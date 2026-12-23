"use client";

import { MoreHorizontal } from "lucide-react";

import { Button } from "@/features/global/components/button/button";
import { RowActionButton } from "@/features/global/components/row-actions/row-action-button";
import { RowActionMenuItem } from "@/features/global/components/row-actions/row-action-menu-item";
import {
  ROW_ACTION_BUTTON_SIZE,
  ROW_ACTION_BUTTON_VARIANT,
  ROW_ACTION_KIND_ORDER,
} from "@/features/global/constants/row-actions.constants";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import type { RowActionItem, RowActionsProps } from "@/features/global/types/row-actions.types";
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerTrigger,
} from "@/features/shadcn/components/ui/dropdrawer";

function sortActions(actions: RowActionItem[]): RowActionItem[] {
  const rank = (action: RowActionItem) => ROW_ACTION_KIND_ORDER.indexOf(action.kind ?? "custom");
  // Array.prototype.sort is stable: custom actions keep the order they came in
  return [...actions].sort((a, b) => rank(a) - rank(b));
}

/**
 * RowActions: the end-of-row buttons of every list, in one order (view, edit, copy, duplicate,
 * custom) with the destructive ones last. Desktop shows every action as a separate icon button;
 * mobile shows every action inside the "more actions" bottom sheet.
 */
export function RowActions({ actions, menuTitle, menuDescription, isSelected }: RowActionsProps) {
  const isMobile = useIsMobile();
  const visible = sortActions(actions.filter((action) => !action.hidden));
  const buttons = isMobile ? [] : visible;

  return (
    <>
      {buttons.map((action) => (
        <RowActionButton key={action.key} action={action} isSelected={isSelected} />
      ))}
      {isMobile && visible.length > 0 && (
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              variant={ROW_ACTION_BUTTON_VARIANT}
              size={ROW_ACTION_BUTTON_SIZE}
              aria-label={menuTitle}
              tooltip={menuTitle}
              data-row-interactive="true"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent title={menuTitle} description={menuDescription}>
            <DropDrawerGroup>
              {visible.map((action) => (
                <RowActionMenuItem key={action.key} action={action} />
              ))}
            </DropDrawerGroup>
          </DropDrawerContent>
        </DropDrawer>
      )}
    </>
  );
}
