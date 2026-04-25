'use client';

import type { PreviewFooterProps } from '@/features/storefront/types/storefront.types';

export function PreviewFooter({ storeName }: PreviewFooterProps) {
    const year = new Date().getFullYear();

    return (
        <footer
            className="mt-auto border-t bg-card"
            style={{ borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}
        >
            <div
                className="container mx-auto px-4 py-6 text-center text-sm"
                style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
            >
                © {year}{' '}
                <span className="font-medium" style={{ color: 'var(--sf-text)' }}>
                    {storeName}
                </span>
                {' '}· Todos los derechos reservados.
            </div>
        </footer>
    );
}
