"use client";

/**
 * NaviBubble — Proactive Speech Bubble
 *
 * Floats above the trigger button with a contextual message.
 * Has an X close button and a "No mostrar más" link with a confirm step
 * so the user knows the action is permanent before committing.
 * Arrow points down-right toward the trigger.
 * Desktop only (the floating trigger it points at is desktop only), and z-[43] keeps it
 * under every z-50 layer: dialogs, drawers, popovers, the sticky header.
 */

import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { NaviBubbleProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';

export function NaviBubble({
  isVisible,
  message,
  onDismiss,
  onDismissForever,
}: NaviBubbleProps) {
  const t = useTranslations('aiAssistant.bubble');
  const [confirming, setConfirming] = useState(false);

  const handleDismissForever = () => {
    onDismissForever();
    setConfirming(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.92 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="fixed right-4 bottom-28 z-[43] w-[220px]"
          data-testid="lanzatito-bubble"
        >
          {/* Bubble card */}
          <div className="relative bg-background border border-border rounded-xl shadow-lg px-3 py-2.5">
            {/* Close button */}
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onDismiss}
              aria-label={t('closeAria')}
              className="absolute top-1 right-1"
            >
              <X className="h-3.5 w-3.5" />
            </Button>

            {!confirming ? (
              <>
                {/* Message */}
                <Text size="caption" tone="foreground" leading="snug" className="pr-5">{message}</Text>

                {/* Never show again — first step */}
                <Button
                  variant="link"
                  size="xs"
                  onClick={() => setConfirming(true)}
                  className="mt-1.5 h-auto p-0 text-[10px] font-normal text-muted-foreground underline underline-offset-2 hover:text-foreground"
                >
                  {t('neverShowAgain')}
                </Button>
              </>
            ) : (
              <>
                {/* Confirm step */}
                <Text size="caption" tone="foreground" leading="snug" className="pr-5">
                  {t('confirmQuestion')}
                </Text>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    variant="link"
                    size="xs"
                    onClick={handleDismissForever}
                    className="h-auto p-0 text-[10px] font-medium text-destructive no-underline hover:text-destructive/80 hover:no-underline"
                  >
                    {t('confirmYes')}
                  </Button>
                  <span className="text-muted-foreground text-[10px]">·</span>
                  <Button
                    variant="link"
                    size="xs"
                    onClick={() => setConfirming(false)}
                    className="h-auto p-0 text-[10px] font-normal text-muted-foreground no-underline hover:text-foreground hover:no-underline"
                  >
                    {t('cancel')}
                  </Button>
                </div>
              </>
            )}

            {/* Arrow pointing down toward the trigger button (right-aligned) */}
            <div
              className="absolute -bottom-[7px] right-8 w-3 h-3 bg-background border-r border-b border-border rotate-45"
              aria-hidden="true"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
