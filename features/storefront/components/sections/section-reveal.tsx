'use client';

/**
 * Section Reveal
 *
 * Shared scroll-reveal wrapper for storefront home sections below the fold
 * (hero animates on mount instead, since it's already in view on load).
 * Fade-up-blur on IntersectionObserver via Framer Motion's whileInView —
 * never a raw scroll listener.
 */

import { motion } from 'motion/react';

const EASE = [0.32, 0.72, 0, 1] as const;

interface SectionRevealProps {
    children: React.ReactNode;
    className?: string;
}

export function SectionReveal({ children, className }: SectionRevealProps) {
    return (
        <motion.div
            className={className}
            initial={{ opacity: 0, y: 32, filter: 'blur(6px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.8, ease: EASE }}
        >
            {children}
        </motion.div>
    );
}
