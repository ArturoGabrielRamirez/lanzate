'use server';

import { ContactNotificationEmail } from '@/features/global/components/email-templates';
import { CATEGORY_LABELS } from '@/features/global/constants/contact-categories';
import { EMAIL_SUPPORT_RECIPIENTS } from '@/features/global/constants/email.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';
import type { ContactFormInput } from '@/features/landing/types/contact-form.types';

export async function sendContactMessageAction(input: ContactFormInput) {
  return actionWrapper(async () => {
    const { name, email, category, message } = await contactFormSchema.validate(input, {
      abortEarly: true,
      stripUnknown: true,
    });

    const categoryLabel = CATEGORY_LABELS[category] ?? 'Soporte';

    // Fire-and-forget — never block user success on email delivery
    sendEmail({
      to: EMAIL_SUPPORT_RECIPIENTS,
      replyTo: email,
      subject: `Nuevo mensaje de soporte - ${categoryLabel}`,
      react: ContactNotificationEmail({ name, email, category, message }),
    }).catch((e) => console.error('[sendContactMessageAction] Email send error:', e));

    return formatSuccess('sections.contact.form.success', null);
  });
}
