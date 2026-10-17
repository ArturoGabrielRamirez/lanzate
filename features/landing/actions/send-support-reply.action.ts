'use server';

import { ReplyEmail } from '@/features/global/components/email-templates';
import { EMAIL_SUPPORT_REPLY } from '@/features/global/constants/email.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { supportReplySchema } from '@/features/landing/schemas/support-reply-form.schema';
import type { SupportReplyInput } from '@/features/landing/schemas/support-reply-form.schema';

export async function sendSupportReplyAction(input: SupportReplyInput) {
  return actionWrapper(async () => {
    const {
      recipientEmail,
      recipientName,
      category,
      originalMessage,
      replyMessage,
      agentName,
    } = await supportReplySchema.validate(input, {
      abortEarly: true,
      stripUnknown: true,
    });

    // Fire-and-forget — never block agent success on email delivery
    sendEmail({
      to: recipientEmail,
      replyTo: EMAIL_SUPPORT_REPLY,
      subject: 'Re: Tu mensaje a Lanzate',
      react: ReplyEmail({
        recipientName,
        category,
        originalMessage,
        replyMessage,
        agentName,
      }),
    }).catch((e) => console.error('[sendSupportReplyAction] Email send error:', e));

    return formatSuccess('reply.form.success', null);
  });
}
