"use client";

import {
  ROW_ACTION_DESTRUCTIVE_KEYBOARD_ATTRIBUTE,
  ROW_ACTION_KEYBOARD_ATTRIBUTE,
} from "@/features/global/constants/row-actions.constants";
import type { RowActionMenuItemProps } from "@/features/global/types/row-actions.types";
import { DropDrawerItem } from "@/features/shadcn/components/ui/dropdrawer";
import { Link } from "@/i18n/navigation";

/** One action of a row inside the "more actions" menu (desktop: destructive ones; phone: all). */
export function RowActionMenuItem({ action }: RowActionMenuItemProps) {
  const { label, icon, kind = "custom", href, destructive, disabled, disabledReason, onSelect } = action;
  const keyboardAttribute = destructive
    ? ROW_ACTION_DESTRUCTIVE_KEYBOARD_ATTRIBUTE
    : ROW_ACTION_KEYBOARD_ATTRIBUTE[kind];
  const attributes = {
    ...(keyboardAttribute ? { [keyboardAttribute]: "true" } : {}),
    title: disabled && disabledReason ? disabledReason : undefined,
  };

  if (href && !disabled) {
    return (
      <DropDrawerItem asChild variant={destructive ? "destructive" : "default"} {...attributes}>
        <Link href={href} onClick={onSelect}>
          {icon}
          {label}
        </Link>
      </DropDrawerItem>
    );
  }

  return (
    <DropDrawerItem
      variant={destructive ? "destructive" : "default"}
      disabled={disabled}
      onSelect={() => onSelect?.()}
      {...attributes}
    >
      {icon}
      {label}
    </DropDrawerItem>
  );
}
