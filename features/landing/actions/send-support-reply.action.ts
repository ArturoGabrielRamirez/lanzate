'use server';

import * as yup from 'yup';

import { ReplyEmail } from '@/features/global/components/email-templates';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

const supportReplySchema = yup.object({
  recipientEmail: yup.string().email().required(),
  recipientName: yup.string().optional(),
  category: yup.string().optional(),
  originalMessage: yup.string().required().min(10),
  replyMessage: yup.string().required().min(10),
  agentName: yup.string().optional(),
});

export type SupportReplyInput = yup.InferType<typeof supportReplySchema>;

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
