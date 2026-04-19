import type { SupportReplyInput } from '@/features/landing/schemas/support-reply-form.schema';

/**
 * Props for the SupportReplyForm component.
 */
export interface SupportReplyFormProps {
  defaultValues?: Partial<SupportReplyInput>;
}
