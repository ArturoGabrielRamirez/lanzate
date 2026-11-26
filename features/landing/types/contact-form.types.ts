import type { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';

import type * as yup from 'yup';


export type ContactFormInput = yup.InferType<typeof contactFormSchema>;

export interface ContactFormProps {
  onSuccess?: () => void;
  className?: string;
  /** Inside a dialog: ends with the shared dialog footer [Cancel] [Send] instead of the lone button. */
  inDialog?: boolean;
}

export interface ContactFormDialogProps {
  ctaLabel: string;
  dialogTitle: string;
  dialogDescription: string;
}
