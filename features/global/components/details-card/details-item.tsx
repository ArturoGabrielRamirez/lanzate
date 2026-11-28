"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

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
  label,
  description,
  value,
  muted = false,
  editTooltip,
  editTrigger,
  hideEditButton = false,
  className,
}: DetailsItemProps) {
  const t = useTranslations('global.detailsItem');
  const editTip = editTooltip ?? t('editTooltip');

  // The compact line of the detail pages (as in the cash shift): muted label, solid figure, a
  // divider under it, as tall as its text. `muted` greys the figure of a datum that is not loaded.
  return (
    <div
      className={cn(
        "group/row flex items-center justify-between gap-3 border-b border-border/40 py-1",
        className,
      )}
    >
      {description ? (
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text as="span" size="sm" tone="muted">
            {label}
          </Text>
          <Text as="span" size="caption">{description}</Text>
        </div>
      ) : (
        <Text as="span" size="sm" tone="muted">
          {label}
        </Text>
      )}
      <div className="flex items-center gap-1">
        {/*
          The pencil goes before the figure, so the figures of all the rows end at the same edge,
          flush against the side of the card, whether or not the row has a pencil. It is as tall as
          the text, 14px (the button overflows it), so a row with a pencil is not taller than one
          without. Shown on hover; on a touch screen there is no hover, so it is always shown. A row
          with no edit action has no pencil: a disabled one that does nothing only suggests something
          that is not there.
        */}
        {!hideEditButton && editTrigger ? (
          <div
            data-slot="details-item-actions"
            className="flex h-3.5 w-6 shrink-0 items-center justify-center opacity-0 transition-opacity group-hover/row:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
          >
            <EditTriggerTooltip tip={editTip}>{editTrigger}</EditTriggerTooltip>
          </div>
        ) : null}
        <Text as="div" size="sm" tone={muted ? "muted" : "inherit"} align="right" tabular>
          {value}
        </Text>
      </div>
    </div>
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
