/**
 * Storefront Feature Types
 *
 * Type definitions for public-facing storefront components.
 * Separate from features/products (merchant dashboard types).
 */

import type { ProductFacetGroup } from '@/features/products/types/facet.types';
import type { VariantWithRelations } from '@/features/products/types/product-detail.types';
import type { ProductAttributeFilter } from '@/features/products/types/product.types';
import type { StorefrontAvailability } from '@/features/storefront/types/storefront-availability.types';
import type { AnyPageSection, BannerSettings, FeaturedProductsSettings, HeroSettings, PromotionsSettings, TextBlockSettings } from '@/features/storefront/types/storefront-sections.types';
import type { StorePublicData, StoreTheme } from '@/features/stores/types';

import type { AttributeType, Store } from '@prisma/client';

/**
 * Params for the buyer Profile page
 */
export interface ProfilePageParams {
    params: Promise<{ locale: string; subdomain: string }>;
}

/**
 * Props for StorefrontLayout component
 */
export interface StorefrontLayoutProps {
    store: Store;
    theme: StoreTheme;
    children: React.ReactNode;
}

/**
 * Props for StorefrontHeader component
 */
export interface StorefrontHeaderProps {
    store: Store;
    theme: StoreTheme;
}

/**
 * Props for StorefrontAccountMenu component
 */
export interface StorefrontAccountMenuProps {
    subdomain: string;
    avatarUrl: string | null;
    accountInitial: string | null;
}

/**
 * Props for StorefrontFooter component
 */
export interface StorefrontFooterProps {
    store: Store;
}

/**
 * Props for StorefrontMembershipCard component — the profile page sidebar
 * card: identity (avatar/name/handle), platform-wide social stats
 * (followers/following/likes/member since), and the actions list.
 */
export interface StorefrontMembershipCardProps {
    displayName: string;
    username: string;
    avatarUrl: string | null;
    /** Pre-formatted "member since" value (e.g. "octubre 2026"), not a full sentence */
    memberSince: string;
    followerCount: number;
    followingCount: number;
    likeCount: number;
    subdomain: string;
}

/**
 * Props for StorefrontProfileActions component (profile page link list:
 * my orders, public profile, account settings)
 */
export interface StorefrontProfileActionsProps {
    subdomain: string;
    username: string;
}

/**
 * Minimal product shape needed by storefront card/grid
 * (avoids importing heavy full product type from merchant layer)
 */
export interface StorefrontProduct {
    id: string;
    name: string;
    slug: string;
    isNew: boolean;
    isFeatured: boolean;
    /** True when the product has zero stock across all active (non-archived) branches. */
    isOutOfStock: boolean;
    images: Array<{
        url: string;
        altText: string | null;
        isPrimary: boolean;
    }>;
    variants: Array<{
        id: string;
        price: number | string;
        /** Resolved event price — null when no active event applies */
        activeEventPrice?: number | null;
        /** Name of the winning sale event — null when no event applies */
        activeEventName?: string | null;
        attributeValues: Array<{
            value: string;
            attribute: { name: string; type: AttributeType };
        }>;
        /** True when THIS variant has zero stock across all active branches (unlike the product-level isOutOfStock above). */
        isOutOfStock: boolean;
    }>;
    /** Lowest active event price across all variants (used for "starting at" display) */
    lowestEventPrice?: number | null;
    /** Name of the event driving the lowestEventPrice */
    lowestEventName?: string | null;
}

/**
 * One flattened "card" — a single variant of a product, ready to render in
 * a grid where each variant gets its own card (see flattenToVariantCards).
 */
export interface StorefrontVariantCardData {
    productId: string;
    productSlug: string;
    productName: string;
    variantId: string;
    price: number | string;
    activeEventPrice?: number | null;
    activeEventName?: string | null;
    /** Joined attribute values for this variant (e.g. "Rojo / M"), null if the variant has none. */
    attributeLabel: string | null;
    /** An IMAGE-type attribute value's URL if this variant has one, else the product's primary/first image. */
    imageUrl: string | null;
    imageAlt: string | null;
    isOutOfStock: boolean;
    isNew: boolean;
    isFeatured: boolean;
}

/**
 * Props for StorefrontVariantCard component
 */
export interface StorefrontVariantCardProps {
    card: StorefrontVariantCardData;
    storeSubdomain: string;
}

/**
 * Props for StorefrontProductGrid component
 */
export interface StorefrontProductGridProps {
    products: StorefrontProduct[];
    storeSubdomain: string;
    emptyMessage?: string;
    /** Caps the number of rendered variant CARDS (applied after flattening products into variants) — e.g. a landing section that must never show more than N cards regardless of how many variants its products have. */
    maxCards?: number;
    /** Refreshes the "Sin stock" badges with a live read on mount (M25). Off for mock data (editor preview). Defaults to true. */
    liveStock?: boolean;
}

/**
 * Props for StorefrontProductListContainer component (Client Component)
 */
export interface StorefrontProductListContainerProps {
    initialProducts: StorefrontProduct[];
    totalPages: number;
    totalCount: number;
    storeSubdomain: string;
    initialSearch?: string;
    initialSort?: string;
    initialPage?: number;
    /** Attribute-filter facets for the current result set — see getProductFacetsAction. */
    facets: ProductFacetGroup[];
    initialAttrs?: ProductAttributeFilter[];
}

/**
 * Props for StorefrontFilterSidebar component
 */
export interface StorefrontFilterSidebarProps {
    facets: ProductFacetGroup[];
    selected: ProductAttributeFilter[];
    onToggle: (definitionId: string, value: string) => void;
    className?: string;
}

/**
 * Props for Storefront Product Listing Page
 */
export interface ProductListingPageProps {
    params: Promise<{ subdomain: string; locale: string }>;
    searchParams: Promise<{
        search?: string;
        sort?: string;
        page?: string;
        /** Raw JSON-encoded ProductAttributeFilter[] — see parseAttrsParam. */
        attrs?: string;
    }>;
}

/**
 * Props for StorefrontContextProvider component
 */
export interface StorefrontContextProviderProps {
    value: StorePublicData;
    children: React.ReactNode;
}

/**
 * Props for HeroSection component
 */
export interface HeroSectionProps {
    store: Store;
    settings: HeroSettings;
}

/**
 * Props for SectionRenderer component
 */
export interface SectionRendererProps {
    sections: AnyPageSection[];
    store: Store;
    storeSubdomain: string;
}

/**
 * Props for FeaturedProductsSection component
 */
export interface FeaturedProductsSectionProps {
    storeId: string;
    storeSubdomain: string;
    settings: FeaturedProductsSettings;
}

/**
 * Props for PromotionsSection component
 */
export interface PromotionsSectionProps {
    storeId: string;
    settings: PromotionsSettings;
}

/**
 * Props for BannerSection component
 */
export interface BannerSectionProps {
    settings: BannerSettings;
}

/**
 * Props for TextBlockSection component
 */
export interface TextBlockSectionProps {
    store: Store;
    settings: TextBlockSettings;
}

/**
 * A single capability badge shown under the hero heading (delivery, pickup, etc.)
 */
export interface HeroContentFeature {
    icon: React.ReactNode;
    label: string;
}

/**
 * Props for HeroContent component
 */
export interface HeroContentProps {
    title: string;
    subtitle: string | null;
    showCoverImage: boolean;
    features: HeroContentFeature[];
    ctaLabel: string;
    ctaHref: string;
}

/**
 * A variant as the public product page sends it to the browser (A6): only
 * what the selector and "Add to cart" use — no cost, barcode or per-branch
 * stock. Built on the server by `toStorefrontVariant`.
 */
export type StorefrontVariant = Pick<VariantWithRelations, 'id' | 'productId' | 'sku' | 'price' | 'attributeValues'> & {
    /** Promo price from the winning sale event(s); null when none applies. */
    activeEventPrice: number | null;
    activeEventName: string | null;
    /** Online availability (M25): the total shown and the per-order cap. Refreshed live in the browser. */
    availability: StorefrontAvailability;
};

/**
 * Props for StorefrontVariantSelector component
 */
export interface StorefrontVariantSelectorProps {
    variants: StorefrontVariant[];
    onVariantChange: (variant: StorefrontVariant) => void;
    /** Pre-selects this variant (and its matching attribute swatches) instead of defaulting to variants[0] — e.g. arriving via a variant card's `?variant=` link. */
    initialVariantId?: string;
    className?: string;
}

/**
 * Props for StorefrontVariantOption component — one pill/swatch within a group
 */
export interface StorefrontVariantOptionProps {
    value: string;
    selected: boolean;
    disabled?: boolean;
    type?: AttributeType;
    onClick: () => void;
}

/**
 * Props for StorefrontFacetOption component — one checkbox-semantics
 * swatch/thumbnail/pill within a filter-sidebar facet group. Same visual
 * language as StorefrontVariantOption, but multi-select (checkbox, not
 * radio) and with a trailing product count.
 */
export interface StorefrontFacetOptionProps {
    value: string;
    count: number;
    selected: boolean;
    type?: AttributeType;
    onClick: () => void;
}

export type ViewportMode = 'desktop' | 'mobile';

export interface PreviewHeaderProps {
    storeName: string;
    logoUrl?: string | null;
    theme: StoreTheme;
}

export interface PreviewHeroProps {
    storeName: string;
    description?: string | null;
    theme: StoreTheme;
}

export interface PreviewFooterProps {
    storeName: string;
}

export interface StorefrontPreviewContainerProps {
    children: React.ReactNode;
    subdomain: string;
    mode: ViewportMode;
}

export interface StorefrontPreviewContentProps {
    storeName: string;
    logoUrl?: string | null;
    storeDescription?: string | null;
    theme: StoreTheme;
}

/** Which existing page of the app a store sends a buyer to for an account. */
export type StorefrontAuthPage = 'login' | 'signup';

export interface BuildStorefrontAuthUrlInput {
    page: StorefrontAuthPage;
    locale: string;
    /**
     * Full address of the store page the buyer is on (the way back). Its host
     * decides the link: same host as the app, a store subdomain (store session
     * handoff) or any other host (the link as it always worked).
     */
    currentUrl: string;
    /** Base URL of the app (defaults to NEXT_PUBLIC_APP_URL). */
    appUrl?: string;
}

/**
 * Props for StorefrontAuthLink — a link from a store page to the app's
 * login/signup page that comes back to the same store page.
 */
export interface StorefrontAuthLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
    page: StorefrontAuthPage;
    /** Store path to come back to (e.g. /s/shop/checkout); default: the current page. */
    returnPath?: string;
}

// ---------------------------------------------------------------------------
// Likes
// ---------------------------------------------------------------------------

export interface StorefrontLikesProviderProps {
    storeId: string;
    children: React.ReactNode;
}

export interface StorefrontLikesContextValue {
    /** True once the first read of what the person already liked has finished */
    ready: boolean;
    /** False for a visitor without session: a click on a heart sends them to log in */
    authenticated: boolean;
    storeLiked: boolean;
    isVariantLiked: (variantId: string) => boolean;
    /** Latest total of a variant after a toggle in this visit, or undefined if there was none */
    variantCount: (variantId: string) => number | undefined;
    toggleVariant: (variantId: string) => Promise<void>;
    toggleStore: () => Promise<void>;
}

export interface StorefrontLikeButtonProps {
    kind: 'variant' | 'store';
    /** Required when kind is 'variant' */
    variantId?: string;
    /** Total shown next to a variant heart until the first toggle (cached page: it can be a bit old) */
    initialCount?: number;
    className?: string;
    style?: React.CSSProperties;
}
