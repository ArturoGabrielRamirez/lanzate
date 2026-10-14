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

// Rendered twice back to back so translateX(-50%) loops seamlessly. The
// spacing is each item's own trailing margin (mr-16), not a flex `gap` on
// the container — a `gap` only applies *between* items, so duplicating the
// array adds one gap less than two full sets' worth (the join between set 1
// and set 2 is counted once, not twice), landing -50% short of the real
// seam and showing a dead gap before it snapped back. With every item
// carrying its own margin, the row is just the same block repeated twice,
// byte for byte, so halving its width always lands exactly on the repeat.
const TRACK_LOGOS = [...LOGOS, ...LOGOS];

/**
 * A narrow, auto-scrolling strip of the tools the product is built on.
 * Hovering the track pauses it (Tailwind's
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
        <div className="flex w-max items-center animate-marquee hover:[animation-play-state:paused]">
          {TRACK_LOGOS.map((logo, index) => {
            const isDuplicate = index >= LOGOS.length;
            return (
              <Tooltip key={`${isDuplicate ? 'dup' : 'orig'}-${logo.id}`}>
                <TooltipTrigger asChild>
                  <span
                    aria-hidden={isDuplicate || undefined}
                    tabIndex={isDuplicate ? -1 : 0}
                    className="mr-16 inline-flex shrink-0 cursor-default items-center opacity-70 transition-opacity hover:opacity-100"
                  >
                    <img
                      src={isDark ? logo.dark : logo.light}
                      alt={logos.items[logo.id].alt}
                      className="h-8 w-auto object-contain"
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p>{logos.items[logo.id].usage}</p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </div>
  );
}
