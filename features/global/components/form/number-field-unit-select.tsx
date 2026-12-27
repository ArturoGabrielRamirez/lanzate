"use client";

import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import type { NumberFieldUnitSelectProps } from "@/features/global/types/form";
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerItem,
  DropDrawerTrigger,
} from "@/features/shadcn/components/ui/dropdrawer";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Unit cell of a NumberField (kg / g, % / $...). A segment of its own inside the
 * field, with a divider, a fixed chevron and a primary hover, so it reads as
 * something you can change. Opens a menu (a bottom sheet on phones); it never
 * converts the typed number.
 */
export function NumberFieldUnitSelect({
  unit,
  position,
  disabled,
}: NumberFieldUnitSelectProps) {
  const t = useTranslations("global.optionSelect");
  const current = unit.options.find((option) => option.value === unit.value);

  return (
    <DropDrawer>
      <DropDrawerTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          aria-label={unit.ariaLabel}
          className={cn(
            "h-[inherit] shrink-0 gap-1.5 self-stretch rounded-none border-input bg-card px-2.5 font-mono text-xs font-semibold text-foreground! hover:bg-primary/10 hover:text-primary! active:scale-100",
            position === "start" ? "border-r" : "border-l",
          )}
        >
          {current?.short ?? current?.label ?? unit.value}
          <ChevronDown className="size-3 opacity-70" aria-hidden="true" />
        </Button>
      </DropDrawerTrigger>
      <DropDrawerContent
        title={unit.ariaLabel ?? t("title")}
        description={t("description")}
        align={position === "start" ? "start" : "end"}
      >
        {unit.options.map((option) => (
          <DropDrawerItem
            key={option.value}
            onClick={() => unit.onValueChange(option.value)}
            icon={option.value === unit.value ? <Check className="h-4 w-4" /> : undefined}
          >
            {option.label}
          </DropDrawerItem>
        ))}
      </DropDrawerContent>
    </DropDrawer>
  );
}
