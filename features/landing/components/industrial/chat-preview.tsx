'use client';

import { motion } from 'motion/react';

const EASE = [0.16, 1, 0.3, 1] as const;

interface ChatPreviewProps {
  userMessage: string;
  replyMessage: string;
}

/** A two-bubble example exchange — the reply streams in character by character, like the real assistant. */
export function ChatPreview({ userMessage, replyMessage }: ChatPreviewProps) {
  const chars = replyMessage.split('');

  return (
    <div className="flex flex-col gap-2 border border-border bg-muted p-4">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.4, ease: EASE }}
        className="ml-auto max-w-[85%] rounded-sm border border-border bg-card px-3 py-2 text-sm text-foreground shadow-sm"
      >
        {userMessage}
      </motion.div>

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: '-60px' }}
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.018, delayChildren: 0.55 } } }}
        className="mr-auto max-w-[85%] rounded-sm bg-primary px-3 py-2 text-sm text-primary-foreground"
      >
        {chars.map((char, i) => (
          <motion.span key={i} variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}>
            {char}
          </motion.span>
        ))}
      </motion.div>
    </div>
  );
}
