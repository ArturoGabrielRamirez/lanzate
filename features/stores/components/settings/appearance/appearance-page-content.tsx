'use client';

import { Monitor, Smartphone } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';


import { Button } from '@/features/global/components/button/button';
import { STOREFRONT_BASE_DOMAIN } from '@/features/global/constants/app.constants';
import {
    StorefrontPreviewContainer,
    type ViewportMode,
} from '@/features/storefront/components/preview/storefront-preview-container';
import { StorefrontPreviewContent } from '@/features/storefront/components/preview/storefront-preview-content';
import { StoreThemesManager } from '@/features/stores/components/settings/appearance/store-themes-manager';
import type { AppearancePageContentProps } from '@/features/stores/types/store-theme.types';
import { mapPrismaThemeToStoreTheme } from '@/features/stores/utils/map-prisma-theme-to-store-theme';

import type { StoreTheme as PrismaStoreTheme } from '@prisma/client';

export function AppearancePageContent({
    subdomain,
    storeName,
    logoUrl,
    storeDescription,
    initialThemes,
    initialActiveTheme,
}: AppearancePageContentProps) {
    const [mode, setMode] = useState<ViewportMode>('desktop');
    const pinnedThemeRef = useRef(initialActiveTheme);
    const [previewTheme, setPreviewTheme] = useState(initialActiveTheme);

    const handleHoverTheme = useCallback((theme: PrismaStoreTheme | null) => {
        setPreviewTheme(theme ? mapPrismaThemeToStoreTheme(theme) : pinnedThemeRef.current);
    }, []);

    const handleActivateTheme = useCallback((theme: PrismaStoreTheme) => {
        const st = mapPrismaThemeToStoreTheme(theme);
        pinnedThemeRef.current = st;
        setPreviewTheme(st);
    }, []);

    return (
        <div className="grid gap-8 lg:grid-cols-2">
            {/* Left: Storefront preview */}
            <div>
                <StorefrontPreviewContainer subdomain={subdomain} mode={mode}>
                    <StorefrontPreviewContent
                        storeName={storeName}
                        logoUrl={logoUrl}
                        storeDescription={storeDescription}
                        theme={previewTheme}
                    />
                </StorefrontPreviewContainer>
            </div>

            {/* Right: Viewport toggle + theme manager */}
            <div className="flex flex-col gap-4">
                {/* Toolbar */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-0.5 rounded-lg border bg-card p-1">
                        <Button
                            size="xs"
                            variant={mode === 'desktop' ? 'default' : 'ghost'}
                            className={mode !== 'desktop' ? 'text-muted-foreground' : undefined}
                            onClick={() => setMode('desktop')}
                            startIcon={<Monitor className="size-3" />}
                        >
                            Escritorio
                        </Button>
                        <Button
                            size="xs"
                            variant={mode === 'mobile' ? 'default' : 'ghost'}
                            className={mode !== 'mobile' ? 'text-muted-foreground' : undefined}
                            onClick={() => setMode('mobile')}
                            startIcon={<Smartphone className="size-3" />}
                        >
                            Móvil
                        </Button>
                    </div>
                    <Button
                        variant="link"
                        size="xs"
                        className="font-mono text-muted-foreground"
                        onClick={() => window.open(`http://${subdomain}.${STOREFRONT_BASE_DOMAIN}`, '_blank', 'noopener,noreferrer')}
                    >
                        {subdomain}.{STOREFRONT_BASE_DOMAIN}
                    </Button>
                </div>

                {/* Theme manager card */}
                <StoreThemesManager
                    subdomain={subdomain}
                    initialThemes={initialThemes}
                    onHoverTheme={handleHoverTheme}
                    onActivateTheme={handleActivateTheme}
                />
            </div>
        </div>
    );
}
