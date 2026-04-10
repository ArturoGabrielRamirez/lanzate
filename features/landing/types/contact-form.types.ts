import type * as yup from 'yup';

import type { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';

export type ContactFormInput = yup.InferType<typeof contactFormSchema>;

export interface ContactFormProps {
  onSuccess?: () => void;
  className?: string;
}
