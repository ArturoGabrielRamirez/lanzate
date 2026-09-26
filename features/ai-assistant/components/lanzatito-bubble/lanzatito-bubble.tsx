"use client";

/**
 * LanzatitoBubble — Proactive Speech Bubble
 *
 * Floats above the trigger button with a contextual message.
 * Has an X close button and a "No mostrar más" link with a confirm step
 * so the user knows the action is permanent before committing.
 * Arrow points down-right toward the trigger.
 */

import { useState } from 'react';

import { X } from 'lucide-react';

import { AnimatePresence, motion } from 'framer-motion';

interface LanzatitoBubbleProps {
  isVisible: boolean;
  message: string;
  onDismiss: () => void;
  onDismissForever: () => void;
}

export function LanzatitoBubble({
  isVisible,
  message,
  onDismiss,
  onDismissForever,
}: LanzatitoBubbleProps) {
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
          className="fixed right-4 bottom-24 lg:bottom-28 z-[98] w-[220px]"
          data-testid="lanzatito-bubble"
        >
          {/* Bubble card */}
          <div className="relative bg-background border border-border rounded-xl shadow-lg px-3 py-2.5">
            {/* Close button */}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Cerrar sugerencia"
              className="absolute top-1.5 right-1.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            {!confirming ? (
              <>
                {/* Message */}
                <p className="text-xs text-foreground pr-5 leading-snug">{message}</p>

                {/* Never show again — first step */}
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="mt-1.5 text-[10px] text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors"
                >
                  No mostrar más
                </button>
              </>
            ) : (
              <>
                {/* Confirm step */}
                <p className="text-xs text-foreground pr-5 leading-snug">
                  ¿Dejar de ver las sugerencias para siempre?
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDismissForever}
                    className="text-[10px] font-medium text-destructive hover:text-destructive/80 transition-colors"
                  >
                    Sí, no mostrar
                  </button>
                  <span className="text-muted-foreground text-[10px]">·</span>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Cancelar
                  </button>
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
