import type { ReactNode } from 'react';

export interface InlineEditFieldProps {
  /** Current value, the one the field starts from when it is edited. */
  value: number;
  /** How the value is shown when it is not being edited (a formatted price, for example). */
  display: ReactNode;
  /** Accessible name of the pencil ("Editar precio"). */
  label: string;
  /** Heading of the panel that opens on phones. */
  title: string;
  /**
   * Saves the new value. Returns the error message to show, or null when it was saved. The field
   * stays open on an error so the person can fix the value.
   */
  onSave: (value: number) => Promise<string | null>;
  /** Without it the value is only shown, with no pencil. */
  canEdit?: boolean;
  min?: number;
  max?: number;
}

export interface InlineEditFormProps extends Pick<InlineEditFieldProps, 'value' | 'label' | 'onSave' | 'min' | 'max'> {
  /** `inline` is the field in the cell with a check and a cross; `panel` is the phone panel with Save and Cancel. */
  layout: 'inline' | 'panel';
  /** Called when the editing ends, saved or cancelled. */
  onDone: () => void;
}
