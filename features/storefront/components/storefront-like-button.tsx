'use client';

/**
 * Storefront Like Button
 *
 * The heart of a variant or of the store (each variant is its own card, so each has its own heart). Filled when the person liked it, outline when not; it stays
 * disabled until the first read of their likes finishes (the page is cached) and is not drawn outside the
 * likes provider (the theme editor's preview). A variant heart can show the total next to it.
 */

import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button';
import { STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants';
import { useStorefrontLikes } from '@/features/storefront/context/likes-context';
import type { StorefrontLikeButtonProps } from '@/features/storefront/types/storefront.types';

export function StorefrontLikeButton({ kind, variantId, initialCount, className, style }: StorefrontLikeButtonProps) {
    const t = useTranslations('storefront.likes');
    const likes = useStorefrontLikes();

    if (!likes || (kind === 'variant' && !variantId)) return null;

    const liked = kind === 'variant' ? likes.isVariantLiked(variantId!) : likes.storeLiked;
    const count = kind === 'variant' ? (likes.variantCount(variantId!) ?? initialCount) : undefined;
    const label = t(kind === 'variant' ? (liked ? 'unlikeProduct' : 'likeProduct') : liked ? 'unlikeStore' : 'likeStore');

    return (
        <StorefrontButton
            variant="ghost"
            size={count === undefined ? 'icon' : 'default'}
            className={className}
            style={style}
            disabled={!likes.ready}
            aria-pressed={liked}
            aria-label={label}
            title={label}
            onClick={() => (kind === 'variant' ? likes.toggleVariant(variantId!) : likes.toggleStore())}
        >
            <Heart
                className="h-5 w-5"
                fill={liked ? 'currentColor' : 'none'}
                style={liked ? { color: STOREFRONT_PRIMARY_COLOR } : undefined}
                aria-hidden="true"
            />
            {count !== undefined && <span className="text-sm tabular-nums">{count}</span>}
        </StorefrontButton>
    );
}
