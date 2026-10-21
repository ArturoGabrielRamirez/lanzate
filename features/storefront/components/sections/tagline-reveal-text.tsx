'use client';

/**
 * Tagline Reveal Text
 *
 * Splits a block of copy into words and lights each one up from a muted
 * tone to the full theme text color, in reading order, as it scrolls into
 * view. Used by TextBlockSection for the mandatory large-type tagline
 * moment. Client component — motion requires it.
 */

import { motion } from 'motion/react';

const EASE = [0.32, 0.72, 0, 1] as const;

interface TaglineRevealTextProps {
    text: string;
}

export function TaglineRevealText({ text }: TaglineRevealTextProps) {
    const words = text.split(' ');

    return (
        <motion.span
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-100px' }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
        >
            {words.map((word, index) => (
                <motion.span
                    key={index}
                    className="mr-[0.28em] inline-block"
                    variants={{
                        hidden: { opacity: 0.3 },
                        visible: { opacity: 1 },
                    }}
                    transition={{ duration: 0.35, ease: EASE }}
                >
                    {word}
                </motion.span>
            ))}
        </motion.span>
    );
}
