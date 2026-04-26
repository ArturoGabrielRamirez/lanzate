import * as yup from 'yup';

export const supportReplySchema = yup.object({
  recipientEmail: yup.string().email().required(),
  originalMessage: yup.string().required().min(10),
  replyMessage: yup.string().required().min(10),
}).shape({
  recipientName: yup.string().optional(),
  category: yup.string().optional(),
  agentName: yup.string().optional(),
});

export interface SupportReplyInput {
  recipientEmail: string;
  originalMessage: string;
  replyMessage: string;
  recipientName: string | undefined;
  category: string | undefined;
  agentName: string | undefined;
}
