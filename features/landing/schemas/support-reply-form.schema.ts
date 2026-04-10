import * as yup from 'yup';

export const supportReplySchema = yup.object({
  recipientEmail: yup.string().email().required(),
  recipientName: yup.string().optional(),
  category: yup.string().optional(),
  originalMessage: yup.string().required().min(10),
  replyMessage: yup.string().required().min(10),
  agentName: yup.string().optional(),
});

export type SupportReplyInput = yup.InferType<typeof supportReplySchema>;
