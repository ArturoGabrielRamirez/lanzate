'use client';

import { PreviewFooter } from '@/features/storefront/components/preview/preview-footer';
import { PreviewHeader } from '@/features/storefront/components/preview/preview-header';
import { PreviewHero } from '@/features/storefront/components/preview/preview-hero';
import { PreviewProducts } from '@/features/storefront/components/preview/preview-products';
import {
    THEME_BORDER_RADIUS_MAP,
    THEME_FONT_FAMILY_MAP,
} from '@/features/storefront/constants/theme-css-maps.constants';
import type { StorefrontPreviewContentProps } from '@/features/storefront/types/storefront.types';

export function StorefrontPreviewContent({
    storeName,
    logoUrl,
    storeDescription,
    theme,
}: StorefrontPreviewContentProps) {
    return (
        <div
            style={
                {
                    '--sf-primary': theme.primaryColor,
                    '--sf-bg': theme.backgroundColor,
                    '--sf-text': theme.textColor,
                    '--sf-radius': THEME_BORDER_RADIUS_MAP[theme.borderRadius],
                    '--sf-font': THEME_FONT_FAMILY_MAP[theme.fontFamily],
                    fontFamily: 'var(--sf-font)',
                    color: 'var(--sf-text)',
                    backgroundColor: 'var(--sf-bg)',
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    position: 'relative',
                } as React.CSSProperties
            }
        >
            <PreviewHeader storeName={storeName} logoUrl={logoUrl} theme={theme} />
            <main className="flex-1">
                <PreviewHero storeName={storeName} description={storeDescription} theme={theme} />
                <PreviewProducts />
            </main>
            {theme.showFooter && <PreviewFooter storeName={storeName} />}
        </div>
    );
}
