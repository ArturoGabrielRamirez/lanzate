/**
 * Storefront Shell Layout
 *
 * Shared layout for all public storefront pages under /s/[subdomain].
 * Fetches store data once (store + theme + section config) and provides:
 *
 * - StorefrontLayout        — injects CSS custom properties (--sf-*)
 * - StorefrontHeader        — sticky header with logo/nav and cart button
 * - StorefrontFooter        — footer (if theme.showFooter is true)
 * - StorefrontContextProvider — exposes store data to client components
 * - CartContextProvider     — exposes cart state/mutations to client components
 *
 * Individual pages only need to render their <main> content.
 */

import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { cache, Suspense } from 'react';

import {
    StorefrontFooter,
    StorefrontHeader,
    StorefrontLayout,
} from '@/features/storefront/components';
import { StorefrontSessionNotice } from '@/features/storefront/components/storefront-session-notice';
import { StorefrontWithdrawalStrip } from '@/features/storefront/components/storefront-withdrawal-strip';
import { CartContextProvider } from '@/features/storefront/context/cart-context';
import { StorefrontLikesProvider } from '@/features/storefront/context/likes-context';
import { StorefrontContextProvider } from '@/features/storefront/context/storefront-context';
import { type StorefrontShellLayoutProps } from '@/features/storefront/types/layout.types';
import { getStorePublicDataAction } from '@/features/stores/actions';

import type { Metadata } from 'next';

const getStorePublicData = cache(async (subdomain: string) => {
    return getStorePublicDataAction(subdomain);
});

export async function generateMetadata({ params }: StorefrontShellLayoutProps): Promise<Metadata> {
    const { locale, subdomain } = await params;
    const t = await getTranslations({ locale, namespace: 'storefront.meta' });
    const result = await getStorePublicData(subdomain);

    if (result.hasError || !result.payload) {
        return { title: t('storeNotFound'), robots: { index: false, follow: false } };
    }

    const { store } = result.payload;

    return {
        title: {
            template: `${store.name} | %s`,
            default: store.name,
        },
        description: store.description ?? t('defaultDescription', { name: store.name }),
    };
}

export default async function StorefrontShellLayout({
    params,
    children,
}: StorefrontShellLayoutProps) {
    const { subdomain } = await params;

    const result = await getStorePublicData(subdomain);

    if (result.hasError || !result.payload) {
        notFound();
    }

    const { store: rawStore, theme, homeSections } = result.payload;

    // Prisma Decimal is not serializable across the server→client boundary;
    // cast back to Store so component prop types stay unchanged
    const store = { ...rawStore, taxRate: rawStore.taxRate.toNumber() } as unknown as typeof rawStore;

    return (
        <StorefrontLayout store={store} theme={theme}>
            <CartContextProvider storeId={store.id}>
                <StorefrontLikesProvider storeId={store.id}>
                    {/* Notice left by the store session handoff (?auth_notice=...); useSearchParams needs Suspense */}
                    <Suspense fallback={null}>
                        <StorefrontSessionNotice />
                    </Suspense>
                    <StorefrontHeader store={store} theme={theme} />
                    <StorefrontContextProvider value={{ store, theme, homeSections }}>
                        {children}
                    </StorefrontContextProvider>
                    {/* The withdrawal link must not disappear with the footer */}
                    {theme.showFooter ? <StorefrontFooter store={store} /> : <StorefrontWithdrawalStrip subdomain={store.subdomain} />}
                </StorefrontLikesProvider>
            </CartContextProvider>
        </StorefrontLayout>
    );
}
