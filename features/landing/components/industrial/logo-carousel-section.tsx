'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/shadcn/components/ui/tooltip';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';

type LogosContent = IndustrialLandingContent['logos'];
type LogoId = keyof LogosContent['items'];

const LOGOS: Array<{ id: LogoId; light: string; dark: string }> = [
  { id: 'mercadopago', light: '/logos/mercado-pago-wordmark.svg', dark: '/logos/mercado-pago-wordmark.svg' },
  { id: 'supabase', light: '/logos/supabase_wordmark_dark.svg', dark: '/logos/supabase_wordmark_light.svg' },
  { id: 'resend', light: '/logos/resend-wordmark-black.svg', dark: '/logos/resend-wordmark-white.svg' },
  { id: 'google', light: '/logos/google-wordmark.svg', dark: '/logos/google-wordmark.svg' },
  { id: 'facebook', light: '/logos/facebook-icon.svg', dark: '/logos/facebook-icon.svg' },
  { id: 'gemini', light: '/logos/gemini_wordmark.svg', dark: '/logos/gemini_wordmark.svg' },
];

/**
 * A narrow, auto-scrolling strip of the tools the product is built on. The
 * track is rendered twice back to back so an exact -50% slide loops
 * seamlessly, and hovering the track pauses it (Tailwind's
 * hover:[animation-play-state:paused]) while the tooltip explains what that
 * tool is used for in the project.
 */
export function LogoCarouselSection({ logos }: { logos: LogosContent }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <div className="border-b border-border py-8">
      <p className="mb-6 px-4 text-center font-mono text-[11px] uppercase tracking-wide text-muted-foreground md:px-10 lg:px-16">
        {logos.label}
      </p>

      <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
        <div className="flex w-max items-center gap-16 animate-marquee hover:[animation-play-state:paused]">
          {[0, 1].map((copy) => (
            <div key={copy} aria-hidden={copy === 1 || undefined} className="flex items-center gap-16">
              {LOGOS.map((logo) => (
                <Tooltip key={`${copy}-${logo.id}`}>
                  <TooltipTrigger asChild>
                    <span tabIndex={copy === 1 ? -1 : 0} className="inline-flex shrink-0 cursor-default items-center opacity-70 transition-opacity hover:opacity-100">
                      <img
                        src={isDark ? logo.dark : logo.light}
                        alt={logos.items[logo.id].alt}
                        className="h-6 w-auto object-contain"
                      />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>{logos.items[logo.id].usage}</p>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
