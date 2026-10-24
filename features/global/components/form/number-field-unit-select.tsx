"use client";

import { ChevronDown } from "lucide-react";

import { Button } from "@/features/global/components/button/button";
import type { NumberFieldUnitSelectProps } from "@/features/global/types/form";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/features/shadcn/components/ui/dropdown-menu";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Unit cell of a NumberField (kg / g, % / $...). A segment of its own inside the
 * field, with a divider, a fixed chevron and a primary hover, so it reads as
 * something you can change. Opens a menu; it never converts the typed number.
 */
export function NumberFieldUnitSelect({
  unit,
  position,
  disabled,
}: NumberFieldUnitSelectProps) {
  const current = unit.options.find((option) => option.value === unit.value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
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
      </DropdownMenuTrigger>
      <DropdownMenuContent align={position === "start" ? "start" : "end"}>
        <DropdownMenuRadioGroup value={unit.value} onValueChange={unit.onValueChange}>
          {unit.options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
