"use client";

import { InfoIcon, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Button,
  Group,
  I18nProvider,
  Input,
  Label,
  NumberField as AriaNumberField,
} from "react-aria-components";
import { Controller, useForm, useFormContext } from "react-hook-form";

import { Button as GlobalButton } from "@/features/global/components/button/button";
import { NumberFieldUnitSelect } from "@/features/global/components/form/number-field-unit-select";
import { RequiredMark } from "@/features/global/components/form/required-mark";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { FIELD_HEIGHT_CLASSNAME, FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";
import { type NumberFieldProps } from "@/features/global/types/form";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import {
  Field,
  FieldDescription,
  FieldError,
} from "@/features/shadcn/components/ui/field";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global reusable NumberField component
 *
 * A numeric stepper input built on React Aria's NumberField for full accessibility
 * (spin-button role, keyboard navigation, screen reader support). Integrates with
 * React Hook Form and stores values as `number | null` (empty → null).
 *
 * Supports two modes:
 * - **RHF mode** (default): pass `name` and use inside a `FormProvider`.
 * - **Controlled mode**: pass `value` + `controlledOnChange` (or omit `name`).
 *   In controlled mode the RHF Controller is skipped and no validation errors are shown.
 *
 * Features:
 * - Optional +/− stepper buttons (`showStepper`, off by default); keyboard Up/Down arrows always work
 * - Optional `tooltip` info button to the right of the input
 * - Integrates with React Hook Form via Controller
 * - Stores value as number | null
 * - `allowDecimals={false}` uses React Aria's formatter to block decimal input natively
 * - Prefix/suffix text addons
 * - Full ARIA semantics (spin-button, label association, invalid state)
 *
 * @example
 * ```tsx
 * // RHF mode — decimal with currency prefix
 * <NumberField name="price" label="Precio" prefix="$" min={0} step={0.01} isRequired />
 *
 * // Small whole counts with a cap: turn the +/− buttons on
 * <NumberField name="quantity" label="Cantidad" min={1} step={1} showStepper />
 *
 * // Controlled mode — stock field in a table
 * <NumberField
 *   value={variant.stock}
 *   controlledOnChange={(val) => update(variant.id, "stock", val)}
 *   label="Stock"
 *   hideLabel
 *   prefix={<Boxes />}
 *   allowDecimals={false}
 *   min={0}
 * />
 * ```
 */
export function NumberField({
  name,
  label,
  placeholder,
  prefix,
  suffix,
  description,
  tooltip,
  value,
  controlledOnChange,
  isRequired = false,
  disabled = false,
  readOnly = false,
  hideLabel = false,
  className,
  autoFocus,
  min,
  max,
  step = 1,
  showStepper = false,
  unitSelect,
  allowDecimals = true,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  translateError,
}: NumberFieldProps) {
  const context = useFormContext();
  const control = context?.control || undefined;
  const backupControl = useForm().control;
  const t = useTranslations();

  const isControlledMode = value !== undefined || name === undefined;

  const renderUI = (
    currentValue: number | null | undefined,
    onChangeValue: (v: number | null) => void,
    onBlurValue: () => void,
    inputRef: React.Ref<HTMLInputElement> | undefined,
    isInvalid: boolean,
    onNativeInput?: React.FormEventHandler<HTMLInputElement>
  ) => (
    <I18nProvider locale="es-AR">
    <AriaNumberField
      // React Aria stays controlled only if it gets a number: an empty field is NaN, not undefined.
      // With undefined it falls back to its own state and writes the last confirmed number back
      // into the input, so the first digit could never be erased.
      value={currentValue ?? NaN}
      onChange={(val) => {
        const normalized = isNaN(val) ? null : val;
        onChangeValue(normalized);
        onChange?.(normalized);
      }}
      onBlur={onBlurValue}
      onKeyDown={onKeyDown}
      minValue={min}
      maxValue={max}
      step={step}
      isDisabled={disabled}
      isReadOnly={readOnly}
      isInvalid={isInvalid}
      formatOptions={
        allowDecimals ? undefined : { maximumFractionDigits: 0 }
      }
      className="w-full"
    >
      <Label className={cn("mb-2 block text-sm font-medium text-foreground", hideLabel && "sr-only")}>
        {label}
        {isRequired && <RequiredMark />}
      </Label>
      <div className="flex w-full items-center gap-1.5">
        <Group
          className={cn(
            "relative inline-flex flex-1 items-center overflow-hidden whitespace-nowrap border border-input bg-muted text-sm transition-shadow",
            FIELD_RADIUS_CLASSNAME,
            FIELD_HEIGHT_CLASSNAME,
            "data-focus-within:border-ring data-focus-within:outline-none data-focus-within:ring-[3px] data-focus-within:ring-ring/20",
            "data-disabled:opacity-50",
            isInvalid &&
              "border-destructive data-focus-within:ring-destructive/20",
            className
          )}
        >
          {showStepper && (
            <Button
              slot="decrement"
              className="flex aspect-square h-[inherit] items-center justify-center border-r border-input bg-transparent text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Minus size={16} strokeWidth={2} aria-hidden="true" />
            </Button>
          )}
          {unitSelect && unitSelect.position === "start" && (
            <NumberFieldUnitSelect unit={unitSelect} position="start" disabled={disabled} />
          )}
          {prefix && (
            <span className="flex select-none items-center self-stretch bg-background pl-2 pr-1 text-sm text-muted-foreground [&>svg]:size-4">
              {prefix}
            </span>
          )}
          <Input
            ref={inputRef}
            placeholder={placeholder}
            autoFocus={autoFocus}
            onFocus={onFocus}
            onBlur={onBlur}
            onInput={onNativeInput}
            className={cn(
              "w-full grow bg-background py-2 font-mono tabular-nums text-foreground focus:outline-none",
              prefix ? "pl-1 pr-3 text-left" : "px-3 text-center"
            )}
          />
          {suffix && (
            <span className="flex select-none items-center self-stretch bg-background pr-2 text-sm text-muted-foreground [&>svg]:size-4">
              {suffix}
            </span>
          )}
          {unitSelect && unitSelect.position !== "start" && (
            <NumberFieldUnitSelect unit={unitSelect} position="end" disabled={disabled} />
          )}
          {showStepper && (
            <Button
              slot="increment"
              className="flex aspect-square h-[inherit] items-center justify-center border-l border-input bg-transparent text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
            </Button>
          )}
        </Group>
        {tooltip && (
          <Tooltip>
            <TooltipTrigger asChild>
              <GlobalButton
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={t("global.form.infoAriaLabel")}
                className="shrink-0 text-muted-foreground/80!"
              >
                <InfoIcon size={16} aria-hidden="true" />
              </GlobalButton>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              {typeof tooltip === "string" ? <Text size="inherit" tone="inherit">{tooltip}</Text> : tooltip}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </AriaNumberField>
    </I18nProvider>
  );

  if (!isControlledMode) {
    return (
      <Controller
        name={name!}
        control={control || backupControl}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            {renderUI(
              field.value,
              (val) => field.onChange(val),
              field.onBlur,
              field.ref,
              fieldState.invalid,
              // Feed the raw native input value to RHF on each keystroke so
              // validation (mode:"onChange") fires before the aria commit on blur.
              (e) => {
                const raw = (e.target as HTMLInputElement).value;
                if (!raw.trim()) { field.onChange(null); return; }
                // es-AR locale: dots are thousands seps, comma is decimal sep
                const normalized = raw.replace(/\./g, '').replace(',', '.');
                const parsed = parseFloat(normalized);
                if (!isNaN(parsed)) field.onChange(parsed);
              }
            )}
            {description && <FieldDescription>{description}</FieldDescription>}
            {fieldState.invalid && (
              <FieldError
                errors={[
                  fieldState.error?.message
                    ? {
                        ...fieldState.error,
                        message: translateError
                          ? translateError(fieldState.error.message)
                          : translateMessageKey(fieldState.error.message, t, fieldState.error.message),
                      }
                    : fieldState.error,
                ]}
              />
            )}
          </Field>
        )}
      />
    );
  }

  return (
    <Field>
      {renderUI(
        value,
        (val) => controlledOnChange?.(val),
        () => {},
        undefined,
        false
      )}
      {description && <FieldDescription>{description}</FieldDescription>}
    </Field>
  );
}
