"use client";

import { EyeIcon, EyeOffIcon, InfoIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useFormContext, Controller, useForm } from "react-hook-form";

import { RequiredMark } from "@/features/global/components/form/required-mark";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/features/global/components/tooltip/tooltip";
import { Text } from "@/features/global/components/typography/text/text";
import { FIELD_HEIGHT_CLASSNAME, FIELD_RADIUS_CLASSNAME, FIELD_SURFACE_CLASSNAME } from "@/features/global/constants/form-field.constants";
import { type InputFieldProps } from "@/features/global/types/form";
import { sanitizeNumericInput } from "@/features/global/utils/sanitize-numeric-input";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/features/shadcn/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/features/shadcn/components/ui/input-group";
import { Textarea } from "@/features/shadcn/components/ui/textarea";
import { cn } from "@/features/shadcn/utils/cn";

/**
 * Global reusable InputField component
 *
 * A comprehensive input component that integrates React Hook Form, shadcn Field and InputGroup,
 * with support for icons, tooltips, password visibility toggle, and inline validation errors.
 * Supports both input and textarea variants through the 'as' prop.
 *
 * Features:
 * - Integrates with React Hook Form via Controller
 * - Password visibility toggle for password fields
 * - Icons and text addons (start/end)
 * - Tooltip support
 * - Inline validation error display
 * - Required field indicators
 * - Customizable styling
 * - Textarea variant support via as="textarea"
 *
 * @example
 * ```tsx
 * // Standard input
 * <InputField
 *   name="email"
 *   label="Email Address"
 *   placeholder="Enter your email"
 *   type="email"
 *   isRequired
 *   startIcon={<MailIcon />}
 * />
 *
 * // Textarea variant
 * <InputField
 *   name="description"
 *   label="Description"
 *   placeholder="Enter description"
 *   as="textarea"
 *   rows={4}
 * />
 * ```
 */
export function InputField({
  name,
  label,
  ariaLabel,
  placeholder,
  value,
  startIcon,
  startText,
  endIcon,
  endText,
  description,
  type = "text",
  tooltip,
  isRequired = false,
  defaultValue,
  disabled = false,
  readOnly = false,
  inputMode = "text",
  numericFilter,
  onChange,
  hideLabel = false,
  className,
  inputClassName,
  maxLength,
  min,
  max,
  autoFocus = false,
  onKeyDown,
  inputRef,
  variant = "default",
  errorMessage,
  as = "input",
  minHeight,
  rows,
}: InputFieldProps) {
  const t = useTranslations();
  const context = useFormContext();
  const control = context?.control || undefined;
  const backupControl = useForm().control;
  const [showPassword, setShowPassword] = useState(false);
  // Links the label to the input when there is no form field name to use as the id (controlled mode)
  const controlledId = useId();

  // Cleans what was typed before it leaves the field (the form, or the `onChange` of the parent)
  const filterNumeric = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (!numericFilter) return;
    const cleaned = sanitizeNumericInput(e.target.value, numericFilter);
    if (cleaned !== e.target.value) e.target.value = cleaned;
  };
  const handleControlledChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    filterNumeric(e);
    onChange?.(e);
  };

  const handleTogglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  // For textarea variant, render a simpler layout without InputGroup
  const isTextarea = as === "textarea";

  if (!name || value !== undefined) {
    const resolvedAriaLabel = ariaLabel ?? (hideLabel ? label : undefined);

    return (
      <Field data-invalid={Boolean(errorMessage)}>
        {!hideLabel && (
          <FieldLabel htmlFor={controlledId}>
            {label}
            {isRequired && <RequiredMark />}
          </FieldLabel>
        )}
        {isTextarea ? (
          <Textarea
            id={controlledId}
            placeholder={placeholder}
            value={value ?? ""}
            aria-label={resolvedAriaLabel}
            aria-invalid={Boolean(errorMessage) || undefined}
            disabled={disabled}
            readOnly={readOnly}
            maxLength={maxLength}
            autoFocus={autoFocus}
            onChange={handleControlledChange}
            onKeyDown={onKeyDown}
            className={cn("bg-card", variant === "surface" && FIELD_SURFACE_CLASSNAME, FIELD_RADIUS_CLASSNAME, inputClassName)}
            style={minHeight ? { minHeight } : undefined}
            rows={rows}
            tabIndex={readOnly ? -1 : 0}
          />
        ) : (
          <InputGroup className={cn(FIELD_RADIUS_CLASSNAME, FIELD_HEIGHT_CLASSNAME, disabled && "bg-card/50 cursor-not-allowed", className, variant === "surface" ? FIELD_SURFACE_CLASSNAME : "bg-card!")}>
            {startIcon && <InputGroupAddon>{startIcon}</InputGroupAddon>}
            {startText && <InputGroupText className="pl-2">{startText}</InputGroupText>}
            <InputGroupInput
              id={controlledId}
              placeholder={placeholder}
              value={value ?? ""}
              type={showPassword ? "text" : type}
              aria-label={resolvedAriaLabel}
              aria-invalid={Boolean(errorMessage) || undefined}
              disabled={disabled}
              readOnly={readOnly}
              inputMode={inputMode}
              maxLength={maxLength}
              min={min}
              max={max}
              autoFocus={autoFocus}
              ref={inputRef}
              onChange={handleControlledChange}
              onKeyDown={onKeyDown}
              className={inputClassName}
              tabIndex={readOnly ? -1 : 0}
            />
            {endText && <InputGroupText className="pr-2">{endText}</InputGroupText>}
            {endIcon && <InputGroupAddon align="inline-end">{endIcon}</InputGroupAddon>}
            {type === "password" && (
              <InputGroupAddon align="inline-end" className="has-[>button]:mr-0">
                <InputGroupButton
                  variant="ghost"
                  aria-label={t("global.form.togglePasswordVisibility")}
                  size="icon-xs"
                  onClick={handleTogglePasswordVisibility}
                >
                  {!showPassword ? <EyeIcon /> : <EyeOffIcon />}
                </InputGroupButton>
              </InputGroupAddon>
            )}
            {tooltip && (
              <InputGroupAddon align="inline-end" className="has-[>button]:mr-0">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InputGroupButton
                      variant="ghost"
                      aria-label={t("global.form.infoAriaLabel")}
                      size="icon-xs"
                    >
                      <InfoIcon />
                    </InputGroupButton>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <Text size="inherit" tone="inherit">{tooltip}</Text>
                  </TooltipContent>
                </Tooltip>
              </InputGroupAddon>
            )}
          </InputGroup>
        )}
        {description && <FieldDescription>{description}</FieldDescription>}
        {errorMessage && <FieldError errors={[{ message: errorMessage }]} />}
      </Field>
    );
  }

  return (
    <Controller
      name={name}
      control={control || backupControl}
      render={({ field, fieldState }) => {
        const resolvedAriaLabel = ariaLabel ?? (hideLabel ? label : undefined);

        const handleChange = (
          e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
        ) => {
          filterNumeric(e);
          field.onChange(e);
          if (onChange) {
            onChange(e);
          }
        };

        return (
          <Field
            data-invalid={fieldState.invalid}
          >
            {!hideLabel && (
              <FieldLabel htmlFor={field.name}>
                {label}
                {isRequired && <RequiredMark />}
              </FieldLabel>
            )}
            {isTextarea ? (
              <Textarea
                placeholder={placeholder}
                value={field.value || ""}
                aria-label={resolvedAriaLabel}
                aria-invalid={fieldState.invalid}
                id={field.name}
                name={field.name}
                onBlur={field.onBlur}
                ref={field.ref as React.Ref<HTMLTextAreaElement>}
                className={cn(
                  "bg-card",
                  variant === "surface" && FIELD_SURFACE_CLASSNAME,
                  FIELD_RADIUS_CLASSNAME,
                  readOnly && "cursor-pointer focus-visible:ring-0",
                  inputClassName,
                  className
                )}
                style={minHeight ? { minHeight } : undefined}
                rows={rows}
                disabled={disabled}
                readOnly={readOnly}
                maxLength={maxLength}
                onChange={handleChange}
                tabIndex={readOnly ? -1 : 0}
                autoFocus={autoFocus}
              />
            ) : (
              <InputGroup
                className={cn(
                  "bg-card",
                  variant === "surface" && FIELD_SURFACE_CLASSNAME,
                  FIELD_RADIUS_CLASSNAME,
                  FIELD_HEIGHT_CLASSNAME,
                  disabled && "bg-background/50 cursor-not-allowed",
                  className
                )}
              >
                {startIcon && <InputGroupAddon>{startIcon}</InputGroupAddon>}
                {startText && (
                  <InputGroupText className="pl-2">{startText}</InputGroupText>
                )}
                <InputGroupInput
                  placeholder={placeholder}
                  value={field.value || ""}
                  aria-label={resolvedAriaLabel}
                  aria-invalid={fieldState.invalid}
                  autoComplete="off"
                  id={field.name}
                  name={field.name}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  type={showPassword ? "text" : type}
                  className={cn(
                    readOnly && "cursor-pointer focus-visible:ring-0",
                    inputClassName
                  )}
                  defaultValue={defaultValue}
                  disabled={disabled}
                  readOnly={readOnly}
                  inputMode={inputMode}
                  maxLength={maxLength}
                  min={min}
                  max={max}
                  onChange={handleChange}
                  tabIndex={readOnly ? -1 : 0}
                  autoFocus={autoFocus}
                />
                {endText && (
                  <InputGroupText className="pr-2">{endText}</InputGroupText>
                )}
                {endIcon && (
                  <InputGroupAddon align="inline-end">{endIcon}</InputGroupAddon>
                )}
                {type === "password" && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      variant="ghost"
                      aria-label={t("global.form.togglePasswordVisibility")}
                      size="icon-xs"
                      onClick={handleTogglePasswordVisibility}
                    >
                      {!showPassword ? <EyeIcon /> : <EyeOffIcon />}
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
                {tooltip && (
                  <InputGroupAddon align="inline-end">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <InputGroupButton
                              variant="ghost"
                              aria-label={t("global.form.infoAriaLabel")}
                              size="icon-xs"
                            >
                              <InfoIcon />
                            </InputGroupButton>
                          </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <Text size="inherit" tone="inherit">{tooltip}</Text>
                      </TooltipContent>
                    </Tooltip>
                  </InputGroupAddon>
                )}
              </InputGroup>
            )}
            {description && <FieldDescription>{description}</FieldDescription>}
            {fieldState.invalid && (
              <FieldError
                errors={[
                  fieldState.error
                    ? {
                        ...fieldState.error,
                        message: translateMessageKey(
                          fieldState.error.message,
                          t,
                          fieldState.error.message ||
                            t('global.errors.validationFailed')
                        ),
                      }
                    : undefined,
                ]}
              />
            )}
          </Field>
        );
      }}
    />
  );
}
