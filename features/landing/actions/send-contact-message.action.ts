'use server';

import { ContactNotificationEmail } from '@/features/global/components/email-templates';
import { EMAIL_SUPPORT } from '@/features/global/constants/email.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { contactFormSchema } from '@/features/landing/schemas/contact-form.schema';
import type { ContactFormInput } from '@/features/landing/types/contact-form.types';

const CATEGORY_LABELS: Record<string, string> = {
  technical: 'Problema técnico',
  products: 'Gestión de productos',
  ecommerce: 'E-commerce y ventas',
  subdomain: 'Subdominios y dominio',
  billing: 'Cuenta y facturación',
  integrations: 'Integraciones',
  general: 'Consulta general',
};

export async function sendContactMessageAction(input: ContactFormInput) {
  return actionWrapper(async () => {
    const { name, email, category, message } = await contactFormSchema.validate(input, {
      abortEarly: true,
      stripUnknown: true,
    });

    const categoryLabel = CATEGORY_LABELS[category] ?? 'Soporte';

    // Fire-and-forget — never block user success on email delivery
    sendEmail({
      to: EMAIL_SUPPORT,
      replyTo: email,
      subject: `Nuevo mensaje de soporte - ${categoryLabel}`,
      react: ContactNotificationEmail({ name, email, category, message }),
    }).catch((e) => console.error('[sendContactMessageAction] Email send error:', e));

    return formatSuccess('sections.contact.form.success', null);
  });
}
