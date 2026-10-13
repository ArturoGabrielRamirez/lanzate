'use client';

import { motion } from 'motion/react';
import { Fragment } from 'react';

import TaglineImg from '@/features/landing/assets/features-section.svg';
import { Exhibit } from '@/features/landing/components/industrial/exhibit';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';

const EASE = [0.16, 1, 0.3, 1] as const;

interface TaglineSectionProps {
  eyebrow: string;
  line1: string;
  line2: string;
  figureCaption: string;
}

/** The mandatory large-type tagline moment — each word lifts from muted to full tone in reading order. */
export function TaglineSection({ eyebrow, line1, line2, figureCaption }: TaglineSectionProps) {
  const lines = [line1.split(' '), line2.split(' ')];

  return (
    <SectionShell id="declaracion" eyebrow={eyebrow}>
      <div className="grid gap-10 md:grid-cols-[1.4fr_1fr] md:items-center">
        <motion.p
          className="text-balance text-4xl font-semibold leading-tight text-foreground md:text-5xl lg:text-6xl"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-100px' }}
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
        >
          {lines.map((words, lineIndex) => (
            <Fragment key={lineIndex}>
              {lineIndex > 0 && <br />}
              {words.map((word, wordIndex) => {
                return (
                  <motion.span
                    key={`${lineIndex}-${wordIndex}`}
                    className="mr-[0.28em] inline-block"
                    variants={{
                      hidden: { opacity: 0.28 },
                      visible: { opacity: 1 },
                    }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    {word}
                  </motion.span>
                );
              })}
            </Fragment>
          ))}
        </motion.p>

        <Reveal delay={0.15}>
          <Exhibit src={TaglineImg} alt="" caption={figureCaption} />
        </Reveal>
      </div>
    </SectionShell>
  );
}
