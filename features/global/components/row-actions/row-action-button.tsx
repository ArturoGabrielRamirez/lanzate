"use client";

import { Button } from "@/features/global/components/button/button";
import { CopyButton } from "@/features/global/components/button/copy-button";
import { ViewDetailsButton } from "@/features/global/components/button/view-details-button";
import { WithShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
import {
  ROW_ACTION_BUTTON_SIZE,
  ROW_ACTION_BUTTON_VARIANT,
  ROW_ACTION_DESTRUCTIVE_KEYBOARD_ATTRIBUTE,
  ROW_ACTION_KEYBOARD_ATTRIBUTE,
} from "@/features/global/constants/row-actions.constants";
import type { RowActionButtonProps } from "@/features/global/types/row-actions.types";

/** One non-destructive action of a row as an icon button with tooltip and aria-label. */
export function RowActionButton({ action, isSelected }: RowActionButtonProps) {
  const { label, icon, destructive, kind = "custom", href, copyValue, disabled, disabledReason, onSelect, shortcut } = action;
  const tooltip = disabled && disabledReason ? disabledReason : label;
  const keyboardAttribute = destructive
    ? ROW_ACTION_DESTRUCTIVE_KEYBOARD_ATTRIBUTE
    : ROW_ACTION_KEYBOARD_ATTRIBUTE[kind];
  const keyboardProps = {
    "data-row-interactive": "true",
    ...(keyboardAttribute ? { [keyboardAttribute]: "true" } : {}),
  };

  let button;
  if (kind === "view" && href && !disabled) {
    button = (
      <ViewDetailsButton
        href={href}
        label={label}
        variant={ROW_ACTION_BUTTON_VARIANT}
        size={ROW_ACTION_BUTTON_SIZE}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.();
        }}
        {...keyboardProps}
      />
    );
  } else if (kind === "copy" && copyValue && !disabled) {
    // CopyButton does not take an onClick, so the span (no box of its own) keeps the click from reaching a clickable row
    button = (
      <span className="contents" onClick={(e) => e.stopPropagation()}>
        <CopyButton
          value={copyValue}
          variant={ROW_ACTION_BUTTON_VARIANT}
          size={ROW_ACTION_BUTTON_SIZE}
          aria-label={label}
          tooltip={label}
          {...keyboardProps}
        />
      </span>
    );
  } else {
    button = (
      <Button
        variant={ROW_ACTION_BUTTON_VARIANT}
        size={ROW_ACTION_BUTTON_SIZE}
        aria-label={label}
        tooltip={tooltip}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) onSelect?.();
        }}
        {...keyboardProps}
      >
        {icon}
      </Button>
    );
  }

  if (shortcut && isSelected !== false) {
    return <WithShortcut letter={shortcut}>{button}</WithShortcut>;
  }
  return button;
}
