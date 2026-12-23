"use client";

import { Lock } from "lucide-react";

import { InputField, SelectField } from "@/features/global/components/form";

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
  if (lockedLabel !== undefined) {
    return <InputField label={label} placeholder="" value={lockedLabel} startIcon={<Lock />} disabled />;
  }

  return (
    <SelectField
      label={label}
      value={value ?? ""}
      onChange={(next) => onChange?.(next)}
      placeholder={placeholder}
      options={(options ?? []).map((option) => ({
        value: option.id,
        label: option.label,
        description: showHint ? option.hint : undefined,
      }))}
      isLoading={loading}
      disabled={disabled}
      errorMessage={invalid ? errorMessage : undefined}
      className={className}
    />
  );
}
