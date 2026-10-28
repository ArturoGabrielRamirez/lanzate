'use client';

/**
 * Storefront Hero Content
 *
 * Animated inner content of the hero (heading, subtitle, capability badges,
 * CTA). Split out from HeroSection because that one is an async Server
 * Component (fetches branches) and motion requires a client boundary.
 */

import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';

import { HeroText } from '@/features/global/components/typography/hero-text/hero-text';
import { Text } from '@/features/global/components/typography/text/text';
import { Button } from '@/features/shadcn/components/ui/button';
import type { HeroContentProps } from '@/features/storefront/types/storefront.types';
import { Link } from '@/i18n/navigation';

const EASE = [0.32, 0.72, 0, 1] as const;

export function HeroContent({ title, subtitle, showCoverImage, features, ctaLabel, ctaHref }: HeroContentProps) {
    const textColor = showCoverImage ? '#ffffff' : 'var(--sf-text)';

    return (
        <motion.div
            className="mx-auto max-w-[680px]"
            initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.8, ease: EASE }}
        >
            <HeroText
                size="lg"
                align="center"
                className="text-balance"
                style={
                    showCoverImage
                        ? { color: '#ffffff' }
                        : {
                            backgroundImage:
                                'linear-gradient(90deg, var(--sf-text), color-mix(in srgb, var(--sf-text) 50%, transparent))',
                            WebkitBackgroundClip: 'text',
                            backgroundClip: 'text',
                            color: 'transparent',
                        }
                }
            >
                {title}
            </HeroText>
            {subtitle && (
                <Text
                    align="center"
                    className="mx-auto mt-4 text-balance text-lg font-normal"
                    style={{
                        color: showCoverImage
                            ? 'rgba(255,255,255,0.85)'
                            : 'color-mix(in srgb, var(--sf-text) 70%, transparent)',
                    }}
                >
                    {subtitle}
                </Text>
            )}

            {features.length > 0 && (
                <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                    {features.map((feature, index) => (
                        <div
                            key={index}
                            className="flex items-center gap-2 text-sm font-medium"
                            style={{ color: textColor }}
                        >
                            <span
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                                style={{
                                    backgroundColor: showCoverImage
                                        ? 'rgba(255,255,255,0.15)'
                                        : 'color-mix(in srgb, var(--sf-primary) 15%, transparent)',
                                    color: showCoverImage ? '#ffffff' : 'var(--sf-primary)',
                                }}
                            >
                                {feature.icon}
                            </span>
                            {feature.label}
                        </div>
                    ))}
                </div>
            )}

            <div className="mt-10">
                <Button asChild size="lg" style={{ backgroundColor: 'var(--sf-primary)' }}>
                    <Link href={ctaHref}>
                        {ctaLabel}
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                </Button>
            </div>
        </motion.div>
    );
}
