'use client';

import { Monitor, Smartphone } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';


import { cn } from '@/features/shadcn/utils/cn';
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
                        <button
                            onClick={() => setMode('desktop')}
                            className={cn(
                                'flex items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors',
                                mode === 'desktop'
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Monitor className="size-3" />
                            Escritorio
                        </button>
                        <button
                            onClick={() => setMode('mobile')}
                            className={cn(
                                'flex items-center gap-1.5 rounded px-2 py-1 text-xs transition-colors',
                                mode === 'mobile'
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Smartphone className="size-3" />
                            Móvil
                        </button>
                    </div>
                    <span className="truncate font-mono text-xs text-muted-foreground">
                        {subdomain}.lanzate.app
                    </span>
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
