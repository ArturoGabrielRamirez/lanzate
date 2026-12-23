"use client";

import { Search, X } from "lucide-react";

import { Button } from "@/features/global/components/button/button";
import { InputField } from "@/features/global/components/form/input-field";
import type { SearchFieldProps } from "@/features/global/types/search-field.types";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Search box of a list's filter bar (products, orders, branches, history,
 * employees, expiry, sale events): magnifier that pulses while the results
 * load, small text, and a clear button once there is something typed.
 * Same 36px height as the bar's buttons (FIELD_HEIGHT_CLASSNAME in InputField).
 * The parent decides the width and owns the value (debounce, URL sync...).
 */
export function SearchField({ label, placeholder, value, onValueChange, clearLabel, isPending = false }: SearchFieldProps) {
  return (
    <InputField
      label={label}
      ariaLabel={label}
      hideLabel
      placeholder={placeholder}
      value={value}
      inputMode="search"
      onChange={(e) => onValueChange(e.currentTarget.value)}
      className="bg-card! backdrop-blur-xs"
      inputClassName="text-xs md:text-xs"
      startIcon={
        <Search
          className={cn("h-4 w-4 text-muted-foreground transition-colors", isPending && "text-primary animate-pulse")}
        />
      }
      endIcon={
        value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onValueChange("")}
            className="size-7 p-0 hover:bg-transparent"
            aria-label={clearLabel}
            noTooltip
          >
            <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
          </Button>
        ) : undefined
      }
    />
  );
}
