"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Item } from "@/features/global/components/item/item";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import type { DetailsItemProps, EditTriggerTooltipProps } from "@/features/global/types/details-card.types";
import { cn } from "@/features/shadcn/utils/cn";


export function DetailsItem({
  icon,
  iconVariant = "primary",
  label,
  value,
  editTooltip,
  editTrigger,
  hideEditButton = false,
  className,
}: DetailsItemProps) {
  const t = useTranslations('global.detailsItem');
  const editTip = editTooltip ?? t('editTooltip');
  return (
    <Item
      layout="horizontal"
      size="sm"
      padding="none"
      rounded="control"
      iconRounded="control"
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
          <div className="text-sm font-medium text-foreground text-right opacity-70 transition-opacity group-hover/row:opacity-100">
            {value}
          </div>
          {/*
            The pencil has its own fixed-width slot at the right edge, after the value, so the pencils
            of all the rows line up in one column whatever the width of the value (and the values
            line up too, with or without a pencil). Shown on hover; on a touch screen there is no
            hover, so it is always shown. A row with no edit action has no pencil: a disabled one
            that does nothing only suggests something that is not there.
          */}
          <div
            data-slot="details-item-actions"
            className="flex size-6 shrink-0 items-center justify-center opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
          >
            {!hideEditButton && editTrigger ? (
              <EditTriggerTooltip tip={editTip}>{editTrigger}</EditTriggerTooltip>
            ) : null}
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
function EditTriggerTooltip({ tip, children }: EditTriggerTooltipProps) {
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
        <TooltipContent><Text size="inherit" tone="inherit">{tip}</Text></TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
