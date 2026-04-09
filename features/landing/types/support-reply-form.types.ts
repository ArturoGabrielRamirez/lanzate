import type { SupportReplyInput } from '@/features/landing/actions/send-support-reply.action';

/**
 * Props for the SupportReplyForm component.
 */
export interface SupportReplyFormProps {
  defaultValues?: Partial<SupportReplyInput>;
}
