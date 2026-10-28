import type { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';

import type * as yup from 'yup';


export type ContactFormInput = yup.InferType<typeof contactFormSchema>;

export interface ContactFormProps {
  onSuccess?: () => void;
  className?: string;
}

export interface ContactFormDialogProps {
  ctaLabel: string;
  dialogTitle: string;
}
