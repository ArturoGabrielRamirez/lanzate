'use client';

import type { PreviewHeroProps } from '@/features/storefront/types/storefront.types';

export function PreviewHero({ storeName, description }: PreviewHeroProps) {
    return (
        <section
            className="py-16"
            style={{
                background: `linear-gradient(135deg, color-mix(in srgb, var(--sf-primary) 10%, transparent), color-mix(in srgb, var(--sf-primary) 4%, transparent))`,
            }}
        >
            <div className="container mx-auto px-4 text-center">
                <h1
                    className="text-4xl font-bold tracking-tight md:text-5xl"
                    style={{ color: 'var(--sf-text)' }}
                >
                    Bienvenidos a {storeName}
                </h1>
                {description && (
                    <p
                        className="mx-auto mt-4 max-w-xl text-lg"
                        style={{ color: 'color-mix(in srgb, var(--sf-text) 70%, transparent)' }}
                    >
                        {description}
                    </p>
                )}
                <div
                    className="mt-8 inline-flex items-center gap-2 px-6 py-3 font-medium text-white"
                    style={{
                        backgroundColor: 'var(--sf-primary)',
                        borderRadius: 'var(--sf-radius)',
                    }}
                >
                    Ver productos
                </div>
            </div>
        </section>
    );
}
