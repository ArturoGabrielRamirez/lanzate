"use client";

import { Eye, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";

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
          <div className="flex items-center gap-0.5 opacity-0 group-hover/row:opacity-100 transition-opacity">
            <Button
              size="icon-sm"
              variant="ghost"
              disabled
              tooltip={viewTip}
              className="size-6"
            >
              <Eye className="size-3.5" />
            </Button>
            {!hideEditButton &&
              (editTrigger ? (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex opacity-50 hover:opacity-100 transition-opacity">{editTrigger}</span>
                    </TooltipTrigger>
                    <TooltipContent><p>{editTip}</p></TooltipContent>
                  </Tooltip>
                </TooltipProvider>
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
