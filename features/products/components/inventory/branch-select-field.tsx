"use client";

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

interface BranchOption {
  id: string;
  name: string;
  address?: string | null;
}

interface BranchSelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  branches: BranchOption[];
  placeholder: string;
  loading?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  errorMessage?: string;
  /** Show the branch address next to its name (used for source, not destination) */
  showAddress?: boolean;
  className?: string;
}

/**
 * BranchSelectField
 *
 * Shared branch picker used for both source and destination in every
 * stock-transfer form. Presentational only — RHF wiring stays in the caller.
 */
export function BranchSelectField({
  label,
  value,
  onChange,
  branches,
  placeholder,
  loading,
  disabled,
  invalid,
  errorMessage,
  showAddress = false,
  className,
}: BranchSelectFieldProps) {
  return (
    <Field data-invalid={invalid} className={className}>
      <FieldLabel className="text-xs font-semibold uppercase tracking-wide">{label}</FieldLabel>
      {loading ? (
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
            {branches.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
                {showAddress && b.address && (
                  <span className="ml-2 text-xs text-muted-foreground">({b.address})</span>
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
