/**
 * Store feature type definitions
 *
 * Re-exports Prisma types and creates extended types for relations
 * following models.md pattern for Prisma type reuse
 */

import type { AnyPageSection } from '@/features/storefront/types/storefront-sections.types';

import type {
  AccountType,
  Product,
  ProductImage,
  ProductVariant,
  Store as PrismaStore,
  StoreTheme as PrismaStoreTheme,
  User,
} from '@prisma/client';

/**
 * Base Store type from Prisma
 *
 * Re-exported from @prisma/client to maintain single source of truth
 */
export type Store = PrismaStore;

/**
 * Serialized Store
 *
 * Store with Decimal fields converted to primitives for client-safe transfer.
 * Used when passing store data from server actions to client components.
 */
export type SerializedStore = Omit<PrismaStore, 'taxRate'> & { taxRate: number };

/**
 * Store with Owner (User) relation
 *
 * Extended type that includes the user who owns this store
 * Used when querying stores with owner data included
 * Includes subdomain and description fields from the Store model
 */
export interface StoreWithOwner extends PrismaStore {
    owner: User;
}

/**
 * Props for subdomain-based pages (storefront + private store detail)
 *
 * Shared by both app/[locale]/s/[subdomain]/page.tsx and
 * app/[locale]/(private)/stores/[subdomain]/page.tsx.
 * The subdomain is a Store concept, so this stays in stores/types.
 */
export interface StorefrontPageProps {
    params: Promise<{ subdomain: string; locale: string }>;
}

/**
 * Store Theme Configuration
 *
 * Defines the visual customization of a public storefront.
 * Today this is returned with static defaults from the data layer.
 * When a `store_themes` table is added to Prisma, only the data
 * function changes — no component updates needed.
 *
 * CSS custom properties are injected at the layout root, allowing
 * all child components to use `var(--sf-*)` without prop drilling.
 */
export interface StoreTheme {
    /** Primary accent color (used for buttons, links, highlights) */
    primaryColor: string;
    /** Page background color */
    backgroundColor: string;
    /** Default text color */
    textColor: string;
    /** Border radius applied consistently across cards and inputs */
    borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'full';
    /** Base font family for the storefront */
    fontFamily: 'sans' | 'serif' | 'mono';
    /** Alignment of the header content */
    headerLayout: 'centered' | 'left' | 'right';
    /** Whether to display the store logo in the header */
    showHeaderLogo: boolean;
    /** Whether to render the footer */
    showFooter: boolean;
}

/**
 * Store Public Data
 *
 * Combined type returned by the public data action.
 * Groups a store record with its associated theme configuration
 * so both are fetched in a single round-trip.
 */
export interface StorePublicData {
    store: Store;
    theme: StoreTheme;
    /** Ordered list of configurable page sections for the storefront home page */
    homeSections: AnyPageSection[];
}

/**
 * Serialized product variant
 *
 * Converts Prisma Decimal fields to number for client-side use.
 * Defined here (not in components.ts) to avoid circular imports with ProductWithRelations.
 * Cross-feature note: same pattern exists in products feature — canonical home TBD.
 */
export type SerializedVariant = Omit<ProductVariant, 'price' | 'promotionalPrice' | 'cost'> & {
    price: number;
    promotionalPrice: number | null;
    cost: number | null;
    /** Optional — matches SerializedProductVariant.totalStock for structural compatibility */
    totalStock?: number;
};

/**
 * Product with images and serialized variants for store pages
 *
 * Canonical definition — uses SerializedVariant (number, not Decimal)
 * because this type is always used in client-facing contexts.
 */
export type ProductWithRelations = Product & {
    images: ProductImage[];
    variants: SerializedVariant[];
};

/**
 * Data returned by getStoreLayoutDataAction — everything the store subdomain layout needs
 */
export interface StoreLayoutData {
  storeId: string;
  isEnabled: boolean;
  sidebarAccessContext: import('@/features/employees/types/employee.types').SidebarAccessContext;
  notificationsData: import('@/features/stores/types/notifications.types').StoreNotificationsData;
}

/**
 * Complete data for the store detail page
 */
export interface StoreDetailPageData {
    store: SerializedStore;
    products: ProductWithRelations[];
    productCount: number;
    branchCount: number;
    /** Count of truly-running sale events (ACTIVE, startAt <= now, no expired endAt) */
    runningEventsCount: number;
    /** Count of active batches that are expired or near expiry */
    expiryAlertCount: number;
}

/**
 * Prisma StoreTheme model re-export for admin use.
 * The existing `StoreTheme` interface above is the storefront "applied theme" view
 * (CSS var injection). This is the DB row shape used by admin CRUD operations.
 */
export type { PrismaStoreTheme };

// Re-exported for use in component prop types
export type { AccountType };
