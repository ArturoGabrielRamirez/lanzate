/**
 * Storefront Hero Section
 *
 * Full-width hero banner for the storefront home page.
 * Settings can be customized per-store; falls back to store data.
 *
 * Two visual modes:
 * - showCoverImage=false (default) — soft brand-tinted gradient + grid pattern,
 *   echoing the private dashboard's bg-grid-pattern treatment but keyed to the
 *   store's own --sf-primary instead of the app's fixed --primary.
 * - showCoverImage=true — store.coverImage as a full-bleed background with a
 *   dark overlay for text contrast.
 */

import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import { Container } from '@/features/global/components/container';
import { HeroText } from '@/features/global/components/typography/hero-text/hero-text';
import { Text } from '@/features/global/components/typography/text/text';
import { Button } from '@/features/shadcn/components/ui/button';
import type { HeroSectionProps } from '@/features/storefront/types/storefront.types';
import { Link } from '@/i18n/navigation';

export async function HeroSection({ store, settings }: HeroSectionProps) {
    const t = await getTranslations('storefront.hero');
    const title = settings.title ?? t('defaultTitle', { name: store.name });
    const subtitle = settings.subtitle ?? store.description;
    const ctaLabel = settings.ctaLabel ?? t('ctaLabel');
    const showCoverImage = settings.showCoverImage && !!store.coverImage;

    return (
        <section
            className="relative overflow-hidden py-20 md:py-28"
            style={
                !showCoverImage
                    ? {
                        background: `linear-gradient(135deg, color-mix(in srgb, var(--sf-primary) 12%, transparent), color-mix(in srgb, var(--sf-primary) 4%, transparent))`,
                    }
                    : undefined
            }
        >
            {!showCoverImage && (
                <div className="absolute inset-0 bg-grid-pattern-sf mask-radial-from-20% mask-radial-to-80% pointer-events-none" />
            )}

            {showCoverImage && store.coverImage && (
                <>
                    <Image
                        src={store.coverImage}
                        alt=""
                        fill
                        priority
                        sizes="100vw"
                        className="object-cover"
                    />
                    <div className="absolute inset-0 bg-black/45" />
                </>
            )}

            <Container className="relative text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
                <HeroText
                    size="lg"
                    style={{ color: showCoverImage ? '#ffffff' : 'var(--sf-text)' }}
                >
                    {title}
                </HeroText>
                {subtitle && (
                    <Text
                        className="mx-auto mt-4 max-w-xl text-lg font-normal"
                        style={{
                            color: showCoverImage
                                ? 'rgba(255,255,255,0.85)'
                                : 'color-mix(in srgb, var(--sf-text) 70%, transparent)',
                        }}
                    >
                        {subtitle}
                    </Text>
                )}
                <Button
                    asChild
                    size="lg"
                    className="mt-8 px-6 text-white [a]:hover:opacity-90"
                    style={{
                        backgroundColor: 'var(--sf-primary)',
                        borderRadius: 'var(--sf-radius)',
                    }}
                >
                    <Link href={`/s/${store.subdomain}/products`}>{ctaLabel}</Link>
                </Button>
            </Container>
        </section>
    );
}
