'use server';

import { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';
import type { ContactFormInput } from '@/features/landing/types/contact-form.types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function sendContactMessageAction(input: ContactFormInput) {
  return actionWrapper(async () => {
    await contactFormSchema.validate(input);
    return formatSuccess('sections.contact.form.success', null);
  });
}
