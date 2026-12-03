'use client';

import { Monitor, Paintbrush, Plus, Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState } from 'react';

import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { STOREFRONT_BASE_DOMAIN } from '@/features/global/constants/app.constants';
import {
    StorefrontPreviewContainer,
    type ViewportMode,
} from '@/features/storefront/components/preview/storefront-preview-container';
import { StorefrontPreviewContent } from '@/features/storefront/components/preview/storefront-preview-content';
import { StoreThemesManager } from '@/features/stores/components/settings/appearance/store-themes-manager';
import type { AppearancePageContentProps, StoreThemesManagerHandle } from '@/features/stores/types/store-theme.types';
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
    const t = useTranslations('store.settings.appearance');
    const [mode, setMode] = useState<ViewportMode>('desktop');
    const pinnedThemeRef = useRef(initialActiveTheme);
    const [previewTheme, setPreviewTheme] = useState(initialActiveTheme);
    const themesManagerRef = useRef<StoreThemesManagerHandle>(null);

    const handleHoverTheme = useCallback((theme: PrismaStoreTheme | null) => {
        setPreviewTheme(theme ? mapPrismaThemeToStoreTheme(theme) : pinnedThemeRef.current);
    }, []);

    const handleActivateTheme = useCallback((theme: PrismaStoreTheme) => {
        const st = mapPrismaThemeToStoreTheme(theme);
        pinnedThemeRef.current = st;
        setPreviewTheme(st);
    }, []);

    return (
        <BaseCard variant="default" rounded="md" grainy divided>
            <BaseCardHeader
                title={t('title')}
                description={t('description')}
                icon={<Paintbrush />}
                action={
                    <Button
                        size="sm"
                        variant="outline"
                        startIcon={<Plus className="size-3.5" />}
                        onClick={() => themesManagerRef.current?.openNew()}
                    >
                        {t('newTheme')}
                    </Button>
                }
            />
            <BaseCardContent>
                <div className="grid gap-8 lg:grid-cols-2">
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-0.5 rounded-lg border bg-card p-1">
                                <Button
                                    size="xs"
                                    variant={mode === 'desktop' ? 'default' : 'ghost'}
                                    className={mode !== 'desktop' ? 'text-muted-foreground' : undefined}
                                    onClick={() => setMode('desktop')}
                                    startIcon={<Monitor className="size-3" />}
                                >
                                    {t('viewportDesktop')}
                                </Button>
                                <Button
                                    size="xs"
                                    variant={mode === 'mobile' ? 'default' : 'ghost'}
                                    className={mode !== 'mobile' ? 'text-muted-foreground' : undefined}
                                    onClick={() => setMode('mobile')}
                                    startIcon={<Smartphone className="size-3" />}
                                >
                                    {t('viewportMobile')}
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
                        <div className={mode === 'mobile' ? 'max-w-xs mx-auto w-full' : undefined}>
                            <StorefrontPreviewContainer subdomain={subdomain} mode={mode}>
                                <StorefrontPreviewContent
                                    storeName={storeName}
                                    logoUrl={logoUrl}
                                    storeDescription={storeDescription}
                                    theme={previewTheme}
                                />
                            </StorefrontPreviewContainer>
                        </div>
                    </div>

                    <StoreThemesManager
                        ref={themesManagerRef}
                        subdomain={subdomain}
                        initialThemes={initialThemes}
                        onHoverTheme={handleHoverTheme}
                        onActivateTheme={handleActivateTheme}
                    />
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}
