'use client';

import { Monitor, Plus, Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { SettingsSection } from '@/features/global/components/settings-section';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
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
        <SettingsSection
            tag={t('tag')}
            title={t('title')}
            description={t('description')}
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
        >
                <div className="grid gap-8 lg:grid-cols-2">
                    <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                            <ToggleGroup<ViewportMode>
                                aria-label={t('viewportLabel')}
                                size="sm"
                                value={mode}
                                onValueChange={setMode}
                                options={[
                                    { value: 'desktop', label: t('viewportDesktop'), icon: <Monitor className="size-3" /> },
                                    { value: 'mobile', label: t('viewportMobile'), icon: <Smartphone className="size-3" /> },
                                ]}
                            />
                            <Button
                                variant="link"
                                size="xs"
                                className="font-mono"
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
        </SettingsSection>
    );
}
