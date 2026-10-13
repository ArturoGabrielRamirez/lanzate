import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame';
import { MotionScope } from '@/features/landing/components/industrial/motion-scope';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import { cn } from '@/features/shadcn/utils/cn';

import type { ReactNode } from 'react';

interface StatusPageShellProps {
  tag: string;
  eyebrow: string;
  children: ReactNode;
  className?: string;
}

/**
 * Frames a single centered status/confirmation card (account removed, email
 * confirmed, deletion status, reset-password confirmation, signup
 * confirmation...) inside the same bounded sheet as every other page, with
 * no figure — these are short transactional moments, not marketing content.
 */
export function StatusPageShell({ tag, eyebrow, children, className }: StatusPageShellProps) {
  return (
    <div className="w-full self-stretch">
      <MotionScope>
        <BlueprintFrame tag={tag} rev="REV. A">
          <SectionShell id="status" eyebrow={eyebrow} last>
            <Reveal className={cn('mx-auto flex w-full max-w-lg justify-center', className)}>
              {children}
            </Reveal>
          </SectionShell>
        </BlueprintFrame>
      </MotionScope>
    </div>
  );
}
