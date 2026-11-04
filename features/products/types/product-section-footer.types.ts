export interface ProductSectionFooterProps {
  /** Closes the form without saving. */
  onCancel: () => void;
  /** Saves the section. */
  onSave: () => void;
  /** The section has something missing or invalid. */
  saveDisabled: boolean;
  isSubmitting: boolean;
  labels: {
    cancel: string;
    save: string;
    saving: string;
  };
}
