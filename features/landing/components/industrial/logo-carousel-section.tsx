'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/features/global/components/tooltip/tooltip';
import { Text } from '@/features/global/components/typography/text/text';
import { LogoLoop } from '@/features/landing/components/industrial/logo-loop';
import type { LogoCarouselSectionProps, LogoId } from '@/features/landing/types/industrial-landing.types';

const LOGOS: Array<{ id: LogoId; light: string; dark: string }> = [
  { id: 'mercadopago', light: '/logos/mercado-pago-wordmark.svg', dark: '/logos/mercado-pago-wordmark.svg' },
  { id: 'supabase', light: '/logos/supabase_wordmark_dark.svg', dark: '/logos/supabase_wordmark_light.svg' },
  { id: 'resend', light: '/logos/resend-wordmark-black.svg', dark: '/logos/resend-wordmark-white.svg' },
  { id: 'google', light: '/logos/google-wordmark.svg', dark: '/logos/google-wordmark.svg' },
  { id: 'facebook', light: '/logos/facebook-icon.svg', dark: '/logos/facebook-icon.svg' },
  { id: 'gemini', light: '/logos/gemini_wordmark.svg', dark: '/logos/gemini_wordmark.svg' },
];

/**
 * A narrow, auto-scrolling strip of the tools the product is built on, via
 * LogoLoop (see logo-loop.tsx) — hovering a logo pauses the loop and shows a
 * tooltip explaining what it's used for in the project.
 */
export function LogoCarouselSection({ logos }: LogoCarouselSectionProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === 'dark';

  const items = LOGOS.map((logo) => ({
    src: isDark ? logo.dark : logo.light,
    alt: logos.items[logo.id].alt,
    title: logos.items[logo.id].usage,
  }));

  return (
    <div className="border-b border-border py-8">
      <Text size="eyebrow" className="mb-6 px-4 text-center md:px-10 lg:px-16">
        {logos.label}
      </Text>

      <LogoLoop
        logos={items}
        speed={60}
        logoHeight={32}
        gap={64}
        pauseOnHover
        fadeOut
        ariaLabel={logos.label}
        renderItem={(item) => (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex cursor-default items-center opacity-70 transition-opacity hover:opacity-100">
                <img src={item.src} alt={item.alt} draggable={false} />
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">
              <Text size="inherit" tone="inherit">{item.title}</Text>
            </TooltipContent>
          </Tooltip>
        )}
      />
    </div>
  );
}
