/**
 * Type definitions for global form components
 *
 * These types define the prop interfaces for reusable form components
 * used throughout the application.
 */

import { type FieldValues, type Resolver, type DefaultValues, type UseFormReturn } from "react-hook-form";

import { type ServerResponse } from "@/features/global/types";
import type { SwitchVariant } from "@/features/global/types/switch.types";

/**
 * Props for the InputField component
 *
 * Defines all possible configuration options for the global InputField component
 * including icons, tooltips, validation, and accessibility features.
 * Supports both input and textarea variants through the 'as' prop.
 */
/** What a number field lets through while typing (see sanitizeNumericInput). */
export type NumericInputFilter = 'integer' | 'decimal';

export type InputFieldProps = {
  /** When absent (or when `value` is provided), the component operates in controlled mode (no RHF). */
  name?: string;
  label: string;
  /** Used when the label is visually hidden (e.g. search inputs). Defaults to `label` when `hideLabel` is true. */
  ariaLabel?: string;
  placeholder: string;
  /** Controlled mode: current value. When provided (or name is absent), skips the RHF Controller. */
  value?: string;
  startIcon?: React.ReactNode;
  startText?: string;
  endIcon?: React.ReactNode;
  endText?: string | React.ReactNode;
  description?: string | React.ReactNode;
  type?: string;
  tooltip?: string | React.ReactNode;
  defaultValue?: string;
  isRequired?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  inputMode?:
    | "text"
    | "email"
    | "search"
    | "tel"
    | "url"
    | "none"
    | "decimal"
    | "numeric"
    | undefined;
  /**
   * Keeps only what a number can hold while typing: `integer` digits, `decimal` digits and one decimal
   * mark. Without it a stray letter reaches the form as `NaN` and the field cannot be erased.
   */
  numericFilter?: NumericInputFilter;
  onChange?: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  hideLabel?: boolean;
  className?: string;
  /** Classes applied to the underlying input/textarea element. */
  inputClassName?: string;
  maxLength?: number;
  /** Lower bound of a `date` or `number` input (the native `min`, a `YYYY-MM-DD` for dates). Not on the textarea. */
  min?: string | number;
  /** Upper bound of a `date` or `number` input (the native `max`, a `YYYY-MM-DD` for dates). Not on the textarea. */
  max?: string | number;
  autoFocus?: boolean;
  variant?: FieldVariant;
  /** Controlled mode: error text under the field (the RHF mode takes it from the form). */
  errorMessage?: string;
  /** Key handler of the input (controlled mode only), e.g. Enter to close a picker. */
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  /** Ref to the input element (controlled mode only), for a shortcut that focuses it. */
  inputRef?: React.Ref<HTMLInputElement>;
  /** Render as textarea instead of input */
  as?: "input" | "textarea";
  /** Minimum height for textarea (only applies when as="textarea") */
  minHeight?: string;
  /** Number of rows for textarea (only applies when as="textarea") */
  rows?: number;
};

/**
 * Props for the NumberField component
 *
 * Defines configuration options for the global NumberField component,
 * a numeric-specific input that stores values as number | null.
 * Empty input is coerced to null.
 */
export type NumberFieldUnitOption = {
  value: string;
  /** Text of the menu item. */
  label: string;
  /** Shorter text for the cell itself (e.g. "%" for "Percentage (%)"). Defaults to `label`. */
  short?: string;
};

export type NumberFieldUnitSelect = {
  value: string;
  options: NumberFieldUnitOption[];
  onValueChange: (value: string) => void;
  /** Accessible name of the unit menu button. */
  ariaLabel: string;
  /** Side of the field the cell sits on. Defaults to "end". */
  position?: 'start' | 'end';
};

export type NumberFieldUnitSelectProps = {
  unit: NumberFieldUnitSelect;
  position: 'start' | 'end';
  disabled?: boolean;
};

export type NumberFieldProps = {
  /** When absent (or when `value` is provided), the component operates in controlled mode (no RHF). */
  name?: string;
  label: string;
  placeholder?: string;
  prefix?: string | React.ReactNode;
  suffix?: string | React.ReactNode;
  description?: string | React.ReactNode;
  /** Shows an info icon button with a tooltip to the right of the input group. */
  tooltip?: string | React.ReactNode;
  /** Controlled mode: current value. When provided (or name is absent), skips the RHF Controller. */
  value?: number | null;
  /** Controlled mode: change handler. */
  controlledOnChange?: (value: number | null) => void;
  isRequired?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  hideLabel?: boolean;
  className?: string;
  autoFocus?: boolean;
  min?: number;
  max?: number;
  step?: number;
  /** Unit cell with a dropdown (kg/g, %/$...) inside the field. Changing it never converts the number. */
  unitSelect?: NumberFieldUnitSelect;
  /** Shows the − and + buttons. Off by default: only for small whole counts with a cap (days, lot quantities); never for money or percentages. */
  showStepper?: boolean;
  /** When false, only whole integers are accepted. Defaults to true. */
  allowDecimals?: boolean;
  onChange?: (value: number | null) => void;
  /** Called when the inner input receives focus. Useful for select-all on focus. */
  onFocus?: React.FocusEventHandler<HTMLInputElement>;
  /** Called when the inner input loses focus. */
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  /** Called on keydown inside the input. */
  onKeyDown?: (e: React.KeyboardEvent<Element>) => void;
  /** Optional function to translate validation error message keys (e.g. pass `t` from useTranslations). */
  translateError?: (key: string) => string;
};

/**
 * Props for the Form component
 *
 * Defines configuration options for the global Form wrapper component
 * including submission handling, validation, loading states, and success/error callbacks.
 *
 * @template T - The type of the form data (extends FieldValues from react-hook-form)
 */
export type FormProps<T extends FieldValues> = {
  children: React.ReactNode;
  resolver?: Resolver<T>;
  contentButton?: string;
  formAction?: (data: T) => Promise<ServerResponse<unknown>>;
  successRedirect?: string;
  successMessage?: string;
  loadingMessage?: string;
  className?: string;
  onComplete?: () => void;
  onSuccess?: () => void;
  onError?: () => void;
  disabled?: boolean;
  submitButton?: boolean;
  resetOnSuccess?: boolean;
  submitButtonClassName?: string;
  onSubmitStart?: () => void | Promise<void>;
  onSubmitEnd?: () => void | Promise<void>;
  defaultValues?: DefaultValues<T>;
  /** Optional external useForm instance. When provided, Form skips its own useForm and uses this instead. */
  methods?: UseFormReturn<T>;
  /** Variant for the submit button. Defaults to "default"; pass "destructive" for cancel/delete flows. */
  submitButtonVariant?: "default" | "destructive" | "secondary" | "outline";
  /**
   * "dialog": the form is the body of a dialog, so instead of the lone submit button it ends with
   * the shared dialog footer [Cancel] [submit] (DialogFormFooter). Default "inline" (the button as always).
   */
  footer?: "inline" | "dialog";
  /** Only with footer="dialog": icon and default text of the submit (default "save"); contentButton still sets the text. */
  submitAction?: "save" | "create" | "confirm";
  /** Only with footer="dialog": what Cancel does besides closing (without it, Cancel just closes the dialog). */
  onCancel?: () => void;
  /** Only with footer="dialog": Cancel's text (default "Cancelar"). */
  cancelLabel?: string;
  /** Only with footer="dialog": false when the form sits inside a wrapper with its own side padding (see DialogFooterProps.bleed). Default true. */
  footerBleed?: boolean;
};

/**
 * Props for the LoadingSubmitButton component
 *
 * Defines configuration options for the loading submit button used within forms.
 */
export type LoadingSubmitButtonProps = {
  text?: string;
  disabled?: boolean;
  className?: string;
  /** Variant override for the submit button. Defaults to "default". */
  variant?: "default" | "destructive" | "secondary" | "outline";
};

/** `surface`: the field sits on a translucent card (the landing's contact forms). */
export type FieldVariant = "default" | "surface";

export type SelectFieldOption = {
  label: string;
  value: string;
  /** Muted detail shown next to the label, in parentheses (a branch's city, a method's fee). */
  description?: string;
  disabled?: boolean;
};

export type SelectFieldProps = {
  /** When absent (or when `value` is provided), the component operates in controlled mode (no RHF). */
  name?: string;
  label: string;
  /** Controlled mode: current value (empty string shows the placeholder). */
  value?: string;
  placeholder?: string;
  options: readonly SelectFieldOption[];
  description?: string | React.ReactNode;
  isRequired?: boolean;
  disabled?: boolean;
  hideLabel?: boolean;
  /** Classes of the field wrapper (layout: width, flex). The look of the select comes from `variant`. */
  className?: string;
  variant?: FieldVariant;
  /** Controlled mode: error text under the select (the RHF mode takes it from the form). */
  errorMessage?: string;
  /** Draws a skeleton of the select while its options load. */
  isLoading?: boolean;
  onChange?: (value: string) => void;
};

export type CheckboxFieldProps = {
  /** React Hook Form mode: the field name (needs a `Form`/`FormProvider` ancestor). Absent with `checked` = controlled mode. */
  name?: string;
  /** Visible text, or the accessible name when `hideLabel` is set. */
  label: string;
  /** Controlled mode: current value (`"indeterminate"` for a group with some of its lines picked). When provided (or `name` is absent) the field does not use React Hook Form. */
  checked?: boolean | "indeterminate";
  onCheckedChange?: (checked: boolean) => void;
  /** Keeps the label as the accessible name only (the row already shows the text next to it). */
  hideLabel?: boolean;
  /**
   * Rich content of the row (name, price, detail lines) drawn inside the clickable label instead of
   * the `label` text, which stays as the accessible name. For a selectable row in a list.
   */
  children?: React.ReactNode;
  disabled?: boolean;
  className?: string;
};

export type SwitchFieldProps = {
  /** React Hook Form mode: the field name (needs a `Form`/`FormProvider` ancestor). Absent with `checked` = controlled mode. */
  name?: string;
  /** Visible text, or the accessible name when `hideLabel` is set. Always required so the switch has a name. */
  label: string;
  /** Controlled mode: current value. When provided (or `name` is absent) the field does not use React Hook Form. */
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Draws only the switch, with the label as its accessible name (for a row that shows the text itself). */
  hideLabel?: boolean;
  description?: string;
  disabled?: boolean;
  /** Look of the switch: `industrial` (default, square) or `rounded` (the base pill). */
  variant?: SwitchVariant;
};

export type AutocompleteOption = {
  value: string;
  /** Text shown in the list. */
  label: string;
};

export type AutocompleteFieldProps = {
  label: string;
  /** Text typed in the input (controlled). */
  value: string;
  onValueChange: (value: string) => void;
  /** Called with the option the user picks from the list. */
  onSelectOption: (option: AutocompleteOption) => void;
  /** Suggestions; the list shows the ones whose label contains the typed text. */
  options: AutocompleteOption[];
  placeholder?: string;
  /** Info icon with a tooltip at the end of the input. */
  tooltip?: string;
  /** Icon at the start of the input. */
  icon?: React.ReactNode;
  autoFocus?: boolean;
};
