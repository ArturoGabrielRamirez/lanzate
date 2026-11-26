/**
 * Storefront Text Block Section
 *
 * Large tagline / value-proposition statement shown once on the home page,
 * separate from the hero. Falls back to the store's own description when
 * no section-specific copy was configured. Renders nothing when neither
 * exists — no filler copy is ever generated for a real store.
 */

import { TaglineRevealText } from '@/features/storefront/components/sections/tagline-reveal-text';
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container';
import type { TextBlockSettings } from '@/features/storefront/types/storefront-sections.types';
import type { TextBlockSectionProps } from '@/features/storefront/types/storefront.types';

const ALIGN_CLASSES: Record<TextBlockSettings['alignment'], string> = {
    left: 'text-left',
    center: 'mx-auto text-center',
    right: 'ml-auto text-right',
};

export function TextBlockSection({ store, settings }: TextBlockSectionProps) {
    const content = settings.content.trim() || store.description;
    if (!content) return null;

    return (
        <section>
            <StorefrontContainer innerClassName="py-16 md:py-20">
                <p
                    className={`max-w-[680px] text-balance text-3xl font-semibold leading-tight md:text-4xl lg:text-5xl ${ALIGN_CLASSES[settings.alignment]}`}
                    style={{ color: 'var(--sf-text)' }}
                >
                    <TaglineRevealText text={content} />
                </p>
            </StorefrontContainer>
        </section>
    );
}
