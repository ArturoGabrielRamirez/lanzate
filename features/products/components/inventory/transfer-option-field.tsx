"use client";

import { Lock } from "lucide-react";

import {
  Field,
  FieldError,
  FieldLabel,
} from "@/features/shadcn/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/features/shadcn/components/ui/select";
import { Skeleton } from "@/features/shadcn/components/ui/skeleton";
import { cn } from "@/features/shadcn/utils/cn";

export interface TransferOption {
  id: string;
  label: string;
  /** Secondary muted text next to the label (branch address, stock count, etc.) */
  hint?: string;
}

interface TransferOptionFieldProps {
  label: string;
  /** Not needed when `lockedLabel` is set */
  value?: string;
  onChange?: (value: string) => void;
  options?: TransferOption[];
  placeholder?: string;
  loading?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  errorMessage?: string;
  showHint?: boolean;
  className?: string;
  /**
   * When set, this field is fixed by the context it was opened from — it
   * renders as a locked, read-only value in the same slot a Select would
   * occupy instead of an interactive picker. `value`/`onChange`/`options`
   * are ignored in this mode.
   */
  lockedLabel?: string;
}

/**
 * TransferOptionField
 *
 * Shared picker used everywhere a stock-transfer form needs to choose an
 * entity — a branch (source/destination) or a variant. Presentational only;
 * RHF wiring (when applicable) stays in the caller. When `lockedLabel` is
 * given, renders a read-only chip instead so a field fixed by context keeps
 * the same visual slot as its interactive siblings.
 */
export function TransferOptionField({
  label,
  value,
  onChange,
  options,
  placeholder,
  loading,
  disabled,
  invalid,
  errorMessage,
  showHint = false,
  className,
  lockedLabel,
}: TransferOptionFieldProps) {
  return (
    <Field data-invalid={invalid} className={className}>
      <FieldLabel className="text-xs font-semibold uppercase tracking-wide font-mono">{label}</FieldLabel>
      {lockedLabel !== undefined ? (
        <div className="flex h-11 items-center gap-2 rounded-xl border-2 border-dashed bg-muted/30 px-3 text-sm font-medium text-muted-foreground">
          <Lock className="size-3.5 shrink-0" />
          <span className="truncate">{lockedLabel}</span>
        </div>
      ) : loading ? (
        <Skeleton className="h-11 w-full rounded-xl" />
      ) : (
        <Select value={value} onValueChange={onChange} disabled={disabled}>
          <SelectTrigger
            className={cn(
              "h-11 rounded-xl border-2 transition-all duration-200",
              "hover:border-primary/50 hover:shadow-md",
              "focus:ring-4 focus:ring-primary/10",
              invalid && "border-destructive"
            )}
          >
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {(options ?? []).map((option) => (
              <SelectItem key={option.id} value={option.id}>
                {option.label}
                {showHint && option.hint && (
                  <span className="ml-2 text-xs text-muted-foreground">({option.hint})</span>
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {invalid && errorMessage && <FieldError errors={[{ message: errorMessage }]} />}
    </Field>
  );
}
