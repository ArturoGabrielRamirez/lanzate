import type { AppLayoutPropsWithParams, LocaleSubdomainParams } from '@/features/layout/types';
import { type AnyPageSection } from '@/features/storefront/types/storefront-sections.types';
import { type StorePublicData, type StoreTheme } from '@/features/stores/types';

export type StorefrontShellLayoutProps = AppLayoutPropsWithParams<LocaleSubdomainParams>;

export interface StorefrontContextValue {
    store: StorePublicData;
    theme: StoreTheme;
    homeSections: AnyPageSection[];
}
