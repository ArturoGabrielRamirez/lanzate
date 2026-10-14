'use client';

import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react';
import { useRef } from 'react';

import type { PointerEvent } from 'react';

const EASE = [0.16, 1, 0.3, 1] as const;

const BAR_HEIGHTS = [34, 58, 44, 72];

const SPRING = { stiffness: 140, damping: 16, mass: 0.4 };

const tagVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

interface HeroMockupProps {
  title: string;
  tags: {
    inventory: string;
    barcode: string;
    sales: string;
    domain: string;
    ai: string;
    whatsapp: string;
    mercadopago: string;
  };
}

/**
 * A tilted, annotated panel standing in for the product's dashboard — the
 * "labels over 3D" moment: a pseudo-3D tilt that follows the cursor, with
 * callouts drifting at a different depth and landing in sequence once the
 * hero scrolls into view.
 */
export function HeroMockup({ title, tags }: HeroMockupProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);

  const rotateX = useSpring(useTransform(pointerY, [0, 1], [20, -4]), SPRING);
  const rotateY = useSpring(useTransform(pointerX, [0, 1], [-26, -2]), SPRING);
  const shiftX = useSpring(useTransform(pointerX, [0, 1], [-7, 7]), SPRING);
  const shiftY = useSpring(useTransform(pointerY, [0, 1], [-7, 7]), SPRING);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return;
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerX.set((event.clientX - rect.left) / rect.width);
    pointerY.set((event.clientY - rect.top) / rect.height);
  }

  function handlePointerLeave() {
    pointerX.set(0.5);
    pointerY.set(0.5);
  }

  return (
    <motion.div
      ref={wrapperRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative mx-auto w-full max-w-md py-6 [perspective:1400px] md:ml-10"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-40px' }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12, delayChildren: 0.45 } } }}
    >
      <motion.div
        className="relative rounded-lg border border-border bg-card shadow-2xl"
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        initial={{ opacity: 0, scale: 0.94 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.7, ease: EASE }}
      >
        <div className="flex items-center gap-1.5 border-b border-border px-4 py-2.5">
          <span className="h-2 w-2 rounded-full bg-primary/70" />
          <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
          <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
          <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">{title}</span>
        </div>

        <motion.div style={{ x: shiftX, y: shiftY }} className="grid grid-cols-5 gap-3 p-4">
          <div className="col-span-3 flex flex-col gap-2">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-2 rounded-sm border border-border/70 bg-muted p-2">
                <div className="h-6 w-6 shrink-0 rounded-sm bg-primary/15" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-1.5 w-3/4 rounded-full bg-foreground/15" />
                  <div className="h-1.5 w-1/3 rounded-full bg-foreground/10" />
                </div>
                {row === 0 && (
                  <div className="relative h-6 w-8 shrink-0 overflow-hidden rounded-sm bg-foreground/90">
                    <span className="absolute inset-x-0.5 top-0 h-[2px] bg-primary animate-scan-line" />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="col-span-2 flex h-[92px] items-end justify-between gap-1.5 rounded-sm border border-border/70 bg-muted p-2">
            {BAR_HEIGHTS.map((h, i) => (
              <div key={i} className="flex h-full w-full items-end">
                <motion.span
                  className="w-full origin-bottom rounded-t-sm bg-primary/70"
                  style={{ height: h }}
                  initial={{ scaleY: 0 }}
                  whileInView={{ scaleY: 1 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.6, delay: 0.55 + i * 0.08, ease: EASE }}
                />
              </div>
            ))}
          </div>
        </motion.div>
      </motion.div>

      <AnnotationTag
        className="-left-4 top-2 md:-left-20"
        label={tags.inventory}
        parallaxX={shiftX}
        parallaxY={shiftY}
        factor={1.6}
      />
      <AnnotationTag
        className="-right-2 top-20 md:-right-16"
        label={tags.barcode}
        align="right"
        parallaxX={shiftX}
        parallaxY={shiftY}
        factor={-1.3}
      />
      <AnnotationTag
        className="-left-8 top-1/2 -translate-y-1/2 md:-left-28"
        label={tags.ai}
        parallaxX={shiftX}
        parallaxY={shiftY}
        factor={2.2}
      />
      <AnnotationTag
        className="-right-6 top-1/2 -translate-y-1/2 md:-right-24"
        label={tags.whatsapp}
        align="right"
        parallaxX={shiftX}
        parallaxY={shiftY}
        factor={-2.4}
      />
      <AnnotationTag
        className="-left-6 bottom-20 md:-left-24"
        label={tags.sales}
        parallaxX={shiftX}
        parallaxY={shiftY}
        factor={-1.9}
      />
      <AnnotationTag
        className="-right-4 bottom-2 md:-right-20"
        label={tags.domain}
        align="right"
        parallaxX={shiftX}
        parallaxY={shiftY}
        factor={1.4}
      />
      <AnnotationTag
        className="-left-4 bottom-2 md:-left-20"
        label={tags.mercadopago}
        parallaxX={shiftX}
        parallaxY={shiftY}
        factor={1.1}
      />
    </motion.div>
  );
}

function AnnotationTag({
  className,
  label,
  align = 'left',
  parallaxX,
  parallaxY,
  factor,
}: {
  className: string;
  label: string;
  align?: 'left' | 'right';
  parallaxX: MotionValue<number>;
  parallaxY: MotionValue<number>;
  factor: number;
}) {
  const x = useTransform(parallaxX, (v) => v * factor);
  const y = useTransform(parallaxY, (v) => v * factor * 0.5);

  return (
    <motion.div
      variants={tagVariants}
      style={{ x, y }}
      transition={{ duration: 0.45, ease: EASE }}
      className={`absolute z-10 hidden items-center gap-2 md:flex ${align === 'right' ? 'flex-row-reverse' : ''} ${className}`}
    >
      <span className="h-px w-5 bg-primary/60" />
      <span className="whitespace-nowrap rounded-sm bg-foreground px-2 py-1 font-mono text-[11px] text-background shadow-sm">
        {label}
      </span>
    </motion.div>
  );
}
