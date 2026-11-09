import { AI_CHAT_STREAM_ERRORS } from '@/features/ai-assistant/constants/ai-assistant.constants';

/**
 * The text the chat stream sends to the panel when the model call fails. The default text of the SDK
 * is a generic "An error occurred" that hides the cause: the panel could not tell a rate limit (wait a
 * few seconds) from a service that is down or a request that took too long. The panel picks its
 * message by these texts.
 */
export function classifyAiStreamError(error: unknown): string {
  const status = (error as { statusCode?: number } | null)?.statusCode;
  const name = (error as { name?: string } | null)?.name ?? '';
  const message = error instanceof Error ? error.message : String(error ?? '');

  if (status === 429 || /quota|rate.?limit|exhausted|too many requests|\b429\b/i.test(message)) {
    return AI_CHAT_STREAM_ERRORS.RATE_LIMITED;
  }
  if (name === 'TimeoutError' || name === 'AbortError' || /timeout|timed out|aborted/i.test(message)) {
    return AI_CHAT_STREAM_ERRORS.TIMEOUT;
  }
  return AI_CHAT_STREAM_ERRORS.UNAVAILABLE;
}
