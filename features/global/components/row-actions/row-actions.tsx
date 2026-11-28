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
  DropDrawerSeparator,
  DropDrawerTrigger,
} from "@/features/shadcn/components/ui/dropdrawer";

function sortActions(actions: RowActionItem[]): RowActionItem[] {
  const rank = (action: RowActionItem) => ROW_ACTION_KIND_ORDER.indexOf(action.kind ?? "custom");
  // Array.prototype.sort is stable: custom actions keep the order they came in
  return [...actions].sort((a, b) => rank(a) - rank(b));
}

/**
 * RowActions: the end-of-row buttons of every list, in one order (view, edit, copy, duplicate,
 * custom) with the destructive ones last inside the "more actions" menu. On a phone everything
 * goes inside that menu (a bottom sheet).
 */
export function RowActions({ actions, menuTitle, menuDescription, isSelected }: RowActionsProps) {
  const isMobile = useIsMobile();
  const visible = sortActions(actions.filter((action) => !action.hidden));
  const regular = visible.filter((action) => !action.destructive);
  const allDestructive = visible.filter((action) => action.destructive);
  // On desktop a destructive action with a shortcut stays a visible button (the list's keyboard
  // handler clicks it), after the others; the rest of the destructive ones go in the menu
  const shortcutDestructive = isMobile ? [] : allDestructive.filter((action) => action.shortcut);
  const destructive = isMobile ? allDestructive : allDestructive.filter((action) => !action.shortcut);
  const buttons = isMobile ? [] : [...regular, ...shortcutDestructive];
  const menuRegular = isMobile ? regular : [];

  return (
    <>
      {buttons.map((action) => (
        <RowActionButton key={action.key} action={action} isSelected={isSelected} />
      ))}
      {menuRegular.length + destructive.length > 0 && (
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
            {menuRegular.length > 0 && (
              <DropDrawerGroup>
                {menuRegular.map((action) => (
                  <RowActionMenuItem key={action.key} action={action} />
                ))}
              </DropDrawerGroup>
            )}
            {menuRegular.length > 0 && destructive.length > 0 && <DropDrawerSeparator />}
            {destructive.length > 0 && (
              <DropDrawerGroup>
                {destructive.map((action) => (
                  <RowActionMenuItem key={action.key} action={action} />
                ))}
              </DropDrawerGroup>
            )}
          </DropDrawerContent>
        </DropDrawer>
      )}
    </>
  );
}
