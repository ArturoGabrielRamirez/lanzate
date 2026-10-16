"use client";

/**
 * ChatInput Component
 *
 * Controlled textarea for composing and submitting messages to Lanzatito.
 *
 * Key behaviors:
 * - Enter (without Shift) submits the message and resets the input
 * - Shift+Enter inserts a newline without submitting
 * - Disabled when the parent signals loading or quota exhaustion
 *
 * Uses the shadcn Textarea primitive for consistent styling.
 * Value is tracked in both state (for controlled rendering) and a separate
 * mutable ref (for immediate read access inside event handlers without stale closures).
 */

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { NAVI_PRELOAD_EVENT } from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { ChatInputProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Textarea } from '@/features/shadcn/components/ui/textarea';

export function ChatInput({ onSubmit, disabled = false }: ChatInputProps) {
  const [value, setValue] = useState('');
  // Mutable ref that always holds the latest value — safe to read inside event handlers
  const valueRef = useRef('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const t = useTranslations('aiAssistant');

  // Return focus to the textarea when the loading state clears so keyboard shortcuts
  // don't steal input (e.g. pressing "1" would open the first store instead of typing)
  useEffect(() => {
    if (!disabled) {
      textareaRef.current?.focus();
    }
  }, [disabled]);

  // Pre-load a question from the guide page without auto-submitting
  useEffect(() => {
    function handlePreload(e: Event) {
      const detail = (e as CustomEvent<{ question: string }>).detail;
      if (!detail?.question) return;
      valueRef.current = detail.question;
      setValue(detail.question);
      textareaRef.current?.focus();
    }
    window.addEventListener(NAVI_PRELOAD_EVENT, handlePreload);
    return () => window.removeEventListener(NAVI_PRELOAD_EVENT, handlePreload);
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const newValue = e.target.value;
    valueRef.current = newValue;
    setValue(newValue);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Shift+Enter — insert a newline (default textarea behavior, no action needed)
    if (event.key === 'Enter' && event.shiftKey) {
      return;
    }

    // Enter alone — submit and prevent the default newline
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  }

  function handleSubmit() {
    // Read from the mutable ref which is always current, even inside batched updates
    const trimmed = valueRef.current.trim();
    if (!trimmed || disabled) return;

    onSubmit(trimmed);
    valueRef.current = '';
    setValue('');

    // Refocus the textarea after submission so the user can keep typing
    textareaRef.current?.focus();
  }

  return (
    <div className="border-t border-border p-2">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={t('inputPlaceholder')}
        disabled={disabled}
        rows={2}
        className="resize-none text-sm min-h-0 focus-visible:ring-1"
        aria-label={t('inputPlaceholder')}
      />
    </div>
  );
}
