/**
 * Navi chat — stalls and failures
 *
 * The chat used to stay on "writing" for ever when the model call hung, and every failure reached the
 * panel as a generic text. The watchdog gives up when no data arrives for a while, and the stream says
 * why it failed (rate limit, timeout, service down) so the panel can tell the person what to do.
 */

import { describe, it, expect, mock } from 'bun:test';

import { AI_CHAT_STREAM_ERRORS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { classifyAiStreamError } from '@/features/ai-assistant/utils/classify-ai-stream-error.utils';
import { createStallWatchdog } from '@/features/ai-assistant/utils/stall-watchdog.utils';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('classifyAiStreamError', () => {
  it('tells a rate limit apart, by status or by message', () => {
    expect(classifyAiStreamError({ statusCode: 429, message: 'x' })).toBe(AI_CHAT_STREAM_ERRORS.RATE_LIMITED);
    expect(classifyAiStreamError(new Error('You exceeded your current quota'))).toBe(AI_CHAT_STREAM_ERRORS.RATE_LIMITED);
    expect(classifyAiStreamError(new Error('Resource has been exhausted'))).toBe(AI_CHAT_STREAM_ERRORS.RATE_LIMITED);
  });

  it('tells a timeout or an abort apart', () => {
    const timeout = Object.assign(new Error('The operation timed out'), { name: 'TimeoutError' });
    expect(classifyAiStreamError(timeout)).toBe(AI_CHAT_STREAM_ERRORS.TIMEOUT);
    expect(classifyAiStreamError(Object.assign(new Error('x'), { name: 'AbortError' }))).toBe(AI_CHAT_STREAM_ERRORS.TIMEOUT);
    expect(classifyAiStreamError(new Error('request timeout'))).toBe(AI_CHAT_STREAM_ERRORS.TIMEOUT);
  });

  it('calls everything else the service being unavailable', () => {
    expect(classifyAiStreamError(new Error('503 Service Unavailable'))).toBe(AI_CHAT_STREAM_ERRORS.UNAVAILABLE);
    expect(classifyAiStreamError(undefined)).toBe(AI_CHAT_STREAM_ERRORS.UNAVAILABLE);
    expect(classifyAiStreamError('boom')).toBe(AI_CHAT_STREAM_ERRORS.UNAVAILABLE);
  });

  it('the texts are the ones the panel looks for', () => {
    expect(AI_CHAT_STREAM_ERRORS.RATE_LIMITED).toMatch(/quota|rate|429|exhausted|limit/i);
    expect(AI_CHAT_STREAM_ERRORS.TIMEOUT).toMatch(/timeout/i);
    expect(AI_CHAT_STREAM_ERRORS.UNAVAILABLE).not.toMatch(/quota|rate|429|exhausted|limit|timeout/i);
  });
});

describe('createStallWatchdog', () => {
  it('goes off when nothing arrives for the time given', async () => {
    const onStall = mock(() => {});
    const watchdog = createStallWatchdog(20, onStall);

    watchdog.arm();
    await wait(60);

    expect(onStall).toHaveBeenCalledTimes(1);
    expect(watchdog.fired).toBe(true);
  });

  it('does not go off while data keeps arriving (arm starts it again)', async () => {
    const onStall = mock(() => {});
    const watchdog = createStallWatchdog(40, onStall);

    watchdog.arm();
    for (let i = 0; i < 4; i++) {
      await wait(20);
      watchdog.arm();
    }
    watchdog.clear();
    await wait(60);

    expect(onStall).not.toHaveBeenCalled();
    expect(watchdog.fired).toBe(false);
  });

  it('does not go off once cleared', async () => {
    const onStall = mock(() => {});
    const watchdog = createStallWatchdog(20, onStall);

    watchdog.arm();
    watchdog.clear();
    await wait(60);

    expect(onStall).not.toHaveBeenCalled();
    expect(watchdog.fired).toBe(false);
  });
});
