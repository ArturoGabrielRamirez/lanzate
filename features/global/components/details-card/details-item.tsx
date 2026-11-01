"use client";

import { Eye, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import type { DetailsItemProps } from "@/features/global/types/details-card.types";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/features/shadcn/components/ui/tooltip";
import { cn } from "@/features/shadcn/utils/cn";

import type { ReactNode } from "react";

export function DetailsItem({
  icon,
  iconVariant = "primary",
  label,
  value,
  viewDetailTooltip,
  editTooltip,
  editTrigger,
  hideEditButton = false,
  className,
}: DetailsItemProps) {
  const t = useTranslations('global.detailsItem');
  const viewTip = viewDetailTooltip ?? t('viewDetailTooltip');
  const editTip = editTooltip ?? t('editTooltip');
  return (
    <Item
      layout="horizontal"
      size="sm"
      padding="none"
      rounded="md"
      variant="ghost"
      hover="primary"
      iconVariant={iconVariant}
      icon={
        <span className="opacity-70 transition-opacity group-hover/row:opacity-100">
          {icon}
        </span>
      }
      label={
        <span className="opacity-70 transition-opacity group-hover/row:opacity-100">
          {label}
        </span>
      }
      className={cn("group/row pl-0 pr-3 bg-transparent dark:bg-transparent", className)}
      suffix={
        <div className="flex items-center gap-1">
          {/* Shown on hover; on a touch screen there is no hover, so they are always shown */}
          <div
            data-slot="details-item-actions"
            className="flex items-center gap-0.5 opacity-0 group-hover/row:opacity-100 pointer-coarse:opacity-100 transition-opacity"
          >
            {/* Placeholder that does nothing yet: not worth a slot on a touch screen */}
            <Button
              size="icon-sm"
              variant="ghost"
              disabled
              tooltip={viewTip}
              className="size-6 pointer-coarse:hidden"
            >
              <Eye className="size-3.5" />
            </Button>
            {!hideEditButton &&
              (editTrigger ? (
                <EditTriggerTooltip tip={editTip}>{editTrigger}</EditTriggerTooltip>
              ) : (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  disabled
                  tooltip={editTip}
                  className="size-6"
                >
                  <Pencil className="size-3.5" />
                </Button>
              ))}
          </div>
          <div className="text-sm font-medium text-foreground text-right opacity-70 transition-opacity group-hover/row:opacity-100">
            {value}
          </div>
        </div>
      }
    />
  );
}

/**
 * The tooltip of an edit pencil that opens a dialog. It is open only while a mouse is over the
 * pencil and closes when the pencil is pressed. Left to Radix it also opened when the pencil got
 * focus, and the focus goes back to the pencil when the dialog closes, so the tooltip stayed open
 * on top of the dialog (and on a touch screen there is no pointer to take away to close it).
 */
function EditTriggerTooltip({ tip, children }: { tip: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <TooltipProvider>
      <Tooltip open={open}>
        <TooltipTrigger asChild>
          <span
            className="inline-flex opacity-50 hover:opacity-100 transition-opacity"
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setOpen(true);
            }}
            onPointerLeave={() => setOpen(false)}
            onPointerDown={() => setOpen(false)}
            onClickCapture={() => setOpen(false)}
          >
            {children}
          </span>
        </TooltipTrigger>
        <TooltipContent><p>{tip}</p></TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
