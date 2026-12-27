"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import {
  ROW_ACTION_DESTRUCTIVE_KEYBOARD_ATTRIBUTE,
  ROW_ACTION_KEYBOARD_ATTRIBUTE,
} from "@/features/global/constants/row-actions.constants";
import { useCopyToClipboard } from "@/features/global/hooks/use-copy-to-clipboard";
import type { RowActionMenuItemProps } from "@/features/global/types/row-actions.types";
import { DropDrawerItem } from "@/features/shadcn/components/ui/dropdrawer";
import { Link } from "@/i18n/navigation";

/**
 * One action of a row inside the "more actions" menu (desktop: destructive ones; phone: all). A
 * disabled item gets no hover (and a phone has none), so its `disabledReason` is a visible second
 * line under the label, besides the native `title`.
 */
export function RowActionMenuItem({ action }: RowActionMenuItemProps) {
  const { label, icon, kind = "custom", href, copyValue, destructive, disabled, disabledReason, onSelect } = action;
  const t = useTranslations("global.copyButton");
  const { copy } = useCopyToClipboard();
  // A copy action is a CopyButton on desktop; inside the phone sheet the item itself copies, with the same toast
  const copiesValue = kind === "copy" && Boolean(copyValue) && !disabled;
  const handleSelect = async () => {
    if (copiesValue && copyValue) {
      const success = await copy(copyValue);
      if (success) toast.success(t("copied"));
    }
    onSelect?.();
  };
  const keyboardAttribute = destructive
    ? ROW_ACTION_DESTRUCTIVE_KEYBOARD_ATTRIBUTE
    : ROW_ACTION_KEYBOARD_ATTRIBUTE[kind];
  const attributes = {
    ...(keyboardAttribute ? { [keyboardAttribute]: "true" } : {}),
    title: disabled && disabledReason ? disabledReason : undefined,
  };
  const content =
    disabled && disabledReason ? (
      <span className="flex flex-col text-left">
        <span>{label}</span>
        <span className="text-xs text-muted-foreground">{disabledReason}</span>
      </span>
    ) : (
      label
    );

  if (href && !disabled) {
    return (
      <DropDrawerItem asChild variant={destructive ? "destructive" : "default"} {...attributes}>
        <Link href={href} onClick={onSelect} className="flex items-center gap-2">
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
      onSelect={handleSelect}
      {...attributes}
    >
      {icon}
      {content}
    </DropDrawerItem>
  );
}
