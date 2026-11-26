/**
 * Storefront Banner Section
 *
 * Full-width promotional image banner, optionally clickable.
 * Renders nothing when the store hasn't configured an image yet.
 */

import Image from 'next/image';

import { SectionReveal } from '@/features/storefront/components/sections/section-reveal';
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container';
import type { BannerSectionProps } from '@/features/storefront/types/storefront.types';

export function BannerSection({ settings }: BannerSectionProps) {
    if (!settings.imageUrl) return null;

    const image = (
        <div
            className="relative aspect-[21/6] w-full overflow-hidden"
            style={{ borderRadius: 'var(--sf-radius)' }}
        >
            <Image
                src={settings.imageUrl}
                alt={settings.altText ?? ''}
                fill
                sizes="(max-width: 1024px) 100vw, 1024px"
                className="object-cover"
            />
        </div>
    );

    return (
        <section>
            <SectionReveal>
                <StorefrontContainer innerClassName="py-8">
                    {settings.linkUrl ? (
                        // Plain <a> — linkUrl may be an external URL, not a typed app route
                        <a
                            href={settings.linkUrl}
                            className="block transition-opacity hover:opacity-90"
                        >
                            {image}
                        </a>
                    ) : (
                        image
                    )}
                </StorefrontContainer>
            </SectionReveal>
        </section>
    );
}
