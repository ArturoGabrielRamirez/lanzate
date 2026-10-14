'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/features/shadcn/utils/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
const CYCLE_MS = 2800;
const WINDOW_SIZE = 3;

interface Exchange {
  user: string;
  reply: string;
}

interface ChatPreviewProps {
  exchanges: Exchange[];
}

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};

/**
 * A looping chat demo: messages slide up into view one at a time and the
 * oldest slides up and out (fading under the mask) once the window is full,
 * like a live conversation ticking forward.
 */
export function ChatPreview({ exchanges }: ChatPreviewProps) {
  const messages = useMemo<ChatMessage[]>(
    () =>
      exchanges.flatMap((exchange, i) => [
        { id: `${i}-user`, role: 'user' as const, text: exchange.user },
        { id: `${i}-assistant`, role: 'assistant' as const, text: exchange.reply },
      ]),
    [exchanges],
  );

  const [visibleCount, setVisibleCount] = useState(Math.min(2, messages.length));
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || messages.length <= 2) return;

    const id = setInterval(() => {
      setVisibleCount((count) => (count >= messages.length ? 2 : count + 1));
    }, CYCLE_MS);

    return () => clearInterval(id);
  }, [messages.length, paused]);

  const visible = messages.slice(Math.max(0, visibleCount - WINDOW_SIZE), visibleCount);

  return (
    <div
      className="relative h-44 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="absolute inset-0 flex flex-col justify-end gap-2 p-4">
        <AnimatePresence initial={false}>
          {visible.map((message) => (
            <motion.div
              key={message.id}
              layout
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -28 }}
              transition={{ duration: 0.45, ease: EASE }}
              className={cn(
                'max-w-[85%] shrink-0 rounded-sm px-3 py-2 text-sm',
                message.role === 'user'
                  ? 'ml-auto border border-border bg-card text-foreground shadow-sm'
                  : 'mr-auto bg-primary text-primary-foreground',
              )}
            >
              {message.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
