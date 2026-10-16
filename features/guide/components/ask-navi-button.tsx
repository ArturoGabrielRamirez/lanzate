"use client";

import { MessageCircle } from 'lucide-react';

import {
  NAVI_PRELOAD_EVENT,
  PANEL_SYNC_EVENT,
} from '@/features/ai-assistant/constants/ai-assistant.constants';
import { Button } from '@/features/global/components/button/button';
import type { AskNaviButtonProps } from '@/features/guide/types/guide.types';

export function AskNaviButton({ question }: AskNaviButtonProps) {
  function handleClick() {
    window.dispatchEvent(
      new CustomEvent(PANEL_SYNC_EVENT, { detail: { open: true } })
    );
    // Delay preload so ChatInput has time to mount after the panel opens
    setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent(NAVI_PRELOAD_EVENT, { detail: { question } })
      );
    }, 50);
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleClick}
      className="gap-1.5 text-xs h-7 self-start"
    >
      <MessageCircle className="size-3.5" />
      Preguntar a Navi
    </Button>
  );
}
