'use client';

/**
 * Storefront Likes Context
 *
 * Holds what the signed-in person already liked in this store, so every heart on the page (product page,
 * grid cards, header) draws from one read. The storefront pages are cached, so that read happens in the
 * browser after load (like the live stock) and the hearts stay neutral until it finishes.
 *
 * A toggle is optimistic: the heart changes at once, the server action runs, and the heart goes back if it
 * fails (the owner or staff of the store cannot like it, a product can stop being available...).
 * A visitor without session is sent to log in and brought back to this page.
 *
 * Components also render outside the provider (the theme editor's preview): `useStorefrontLikes` returns
 * null there and the hearts are not drawn.
 */

import { useLocale, useTranslations } from 'next-intl';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { getMyStoreLikesAction, toggleVariantLikeAction, toggleStoreLikeAction } from '@/features/likes/actions';
import type { StorefrontLikesContextValue, StorefrontLikesProviderProps } from '@/features/storefront/types/storefront.types';
import { buildStorefrontAuthUrl } from '@/features/storefront/utils/storefront-auth-url';

const StorefrontLikesContext = createContext<StorefrontLikesContextValue | null>(null);

export function StorefrontLikesProvider({ storeId, children }: StorefrontLikesProviderProps) {
    const locale = useLocale();
    const t = useTranslations();
    const [ready, setReady] = useState(false);
    const [authenticated, setAuthenticated] = useState(false);
    const [variantIds, setVariantIds] = useState<Set<string>>(() => new Set());
    const [storeLiked, setStoreLiked] = useState(false);
    const [counts, setCounts] = useState<Record<string, number>>({});
    // A heart that is mid-request ignores more clicks
    const pending = useRef<Set<string>>(new Set());

    useEffect(() => {
        let cancelled = false;
        getMyStoreLikesAction(storeId)
            .then((result) => {
                if (cancelled || result.hasError || !result.payload) return;
                setAuthenticated(result.payload.authenticated);
                setVariantIds(new Set(result.payload.variantIds));
                setStoreLiked(result.payload.storeLiked);
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setReady(true);
            });
        return () => {
            cancelled = true;
        };
    }, [storeId]);

    const goToLogin = useCallback(() => {
        window.location.assign(buildStorefrontAuthUrl({ page: 'login', locale, currentUrl: window.location.href }));
    }, [locale]);

    const toggleVariant = useCallback(
        async (variantId: string) => {
            if (!authenticated) return goToLogin();
            const key = `variant:${variantId}`;
            if (pending.current.has(key)) return;
            pending.current.add(key);

            const wasLiked = variantIds.has(variantId);
            const setLiked = (liked: boolean) =>
                setVariantIds((current) => {
                    const next = new Set(current);
                    if (liked) next.add(variantId);
                    else next.delete(variantId);
                    return next;
                });

            setLiked(!wasLiked);
            try {
                const result = await toggleVariantLikeAction(variantId);
                if (result.hasError || !result.payload) {
                    setLiked(wasLiked);
                    toast.error(t(result.message as never));
                } else {
                    setLiked(result.payload.liked);
                    const { count } = result.payload;
                    setCounts((current) => ({ ...current, [variantId]: count }));
                }
            } catch {
                setLiked(wasLiked);
            } finally {
                pending.current.delete(key);
            }
        },
        [authenticated, goToLogin, variantIds, t],
    );

    const toggleStore = useCallback(async () => {
        if (!authenticated) return goToLogin();
        if (pending.current.has('store')) return;
        pending.current.add('store');

        const wasLiked = storeLiked;
        setStoreLiked(!wasLiked);
        try {
            const result = await toggleStoreLikeAction(storeId);
            if (result.hasError || !result.payload) {
                setStoreLiked(wasLiked);
                toast.error(t(result.message as never));
            } else {
                setStoreLiked(result.payload.liked);
            }
        } catch {
            setStoreLiked(wasLiked);
        } finally {
            pending.current.delete('store');
        }
    }, [authenticated, goToLogin, storeId, storeLiked, t]);

    const value = useMemo<StorefrontLikesContextValue>(
        () => ({
            ready,
            authenticated,
            storeLiked,
            isVariantLiked: (variantId) => variantIds.has(variantId),
            variantCount: (variantId) => counts[variantId],
            toggleVariant,
            toggleStore,
        }),
        [ready, authenticated, storeLiked, variantIds, counts, toggleVariant, toggleStore],
    );

    return <StorefrontLikesContext.Provider value={value}>{children}</StorefrontLikesContext.Provider>;
}

/** The likes of this store, or null outside the provider (the theme editor's preview). */
export function useStorefrontLikes(): StorefrontLikesContextValue | null {
    return useContext(StorefrontLikesContext);
}
