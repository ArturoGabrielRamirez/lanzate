'use client';

import type { PreviewHeaderProps } from '@/features/storefront/types/storefront.types';

export function PreviewHeader({ storeName, logoUrl, theme }: PreviewHeaderProps) {
    const alignClass =
        theme.headerLayout === 'centered'
            ? 'justify-center'
            : theme.headerLayout === 'right'
              ? 'justify-end'
              : 'justify-between';

    const initial = storeName.charAt(0).toUpperCase();

    return (
        <header
            className="border-b bg-card/95 backdrop-blur"
            style={{ borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}
        >
            <div className={`container mx-auto flex items-center gap-4 px-4 py-4 ${alignClass}`}>
                <div
                    className="flex items-center gap-2.5 font-bold"
                    style={{ color: 'var(--sf-text)' }}
                >
                    {theme.showHeaderLogo && logoUrl ? (
                        <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={logoUrl}
                                alt={`${storeName} logo`}
                                className="h-full w-full object-cover"
                            />
                        </div>
                    ) : (
                        <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold text-white"
                            style={{ backgroundColor: 'var(--sf-primary)' }}
                        >
                            {initial}
                        </div>
                    )}
                    <span className="text-lg leading-tight">{storeName}</span>
                </div>

                {theme.headerLayout !== 'centered' && (
                    <nav>
                        <span
                            className="rounded-md px-3 py-1.5 text-sm font-medium"
                            style={{ color: 'var(--sf-text)' }}
                        >
                            Productos
                        </span>
                    </nav>
                )}

                {theme.headerLayout === 'centered' && (
                    <nav className="absolute right-4 top-1/2 -translate-y-1/2">
                        <span
                            className="rounded-md px-3 py-1.5 text-sm font-medium"
                            style={{ color: 'var(--sf-text)' }}
                        >
                            Productos
                        </span>
                    </nav>
                )}
            </div>
        </header>
    );
}
