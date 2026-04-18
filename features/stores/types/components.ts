/**
 * Store Component Types
 *
 * Props interfaces for store-related components.
 */


import type { Branch } from '@/features/stores/types/branch';
import type { RawSearchParams } from '@/features/stores/types/branch-listing.types';
import type { BranchWithPaymentMethods } from '@/features/stores/types/branch-payment-methods.types';
import type { ProductWithRelations, SerializedStore, SerializedVariant } from '@/features/stores/types/store';

import type { AccountType, ProductReview, SurchargeType } from '@prisma/client';
import type { LucideIcon } from 'lucide-react';

export type { SerializedVariant };

export interface CreateStoreFormProps {
    className?: string;
}

export interface CreateStoreButtonProps {
    /** Optional className for styling customization */
    className?: string;
    /** Whether the button is disabled */
    disabled?: boolean;
}

export interface FirstStoreCTAProps {
    /** Current number of stores the user has */
    currentStoreCount: number;
    /** User's account type (FREE, PRO, ENTERPRISE) */
    accountType: AccountType;
}

export interface StoreDetailProps {
    store: SerializedStore;
    products?: ProductWithRelations[];
    productCount?: number;
    branchCount?: number;
}

export interface StoresListProps {
    stores: SerializedStore[];
    accountType: AccountType;
    totalCount: number;
}

export interface StoresListSkeletonProps {
    cardCount?: number;
}

export interface DeleteStoreButtonProps {
    store: SerializedStore;
}

export interface StoreHeaderBarProps {
    subdomain: string;
}

export interface StoreHeaderVisualProps {
    store: SerializedStore;
    isOwner?: boolean;
    productId?: string;
    subdomain?: string;
}

export type StoreMediaPickerType = 'logo' | 'cover';
export type StoreMediaPickerMethod = 'upload' | 'camera' | 'edit';

export interface StoreMediaPickerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    mediaType: StoreMediaPickerType;
    currentImageUrl?: string | null;
    onMethodSelect: (method: StoreMediaPickerMethod) => void;
}

export interface EditStoreImagesButtonProps {
    storeId: string;
    mediaType: StoreMediaPickerType;
    currentImageUrl?: string | null;
    trigger: React.ReactNode;
}

export interface AdminPanelSectionProps {
    subdomain: string;
    productCount: number;
    branchCount: number;
}

export interface AdminCardProps {
    icon: LucideIcon;
    iconClassName?: string;
    title: string;
    subtitle: string;
    href?: string;
    disabled?: boolean;
}

export interface StoreConfigLinkProps {
    subdomain: string;
}

export interface StoreTabsProps {
    storeSubdomain: string;
    products: ProductWithRelations[];
    reviews?: (ProductReview & {
        user?: {
            name: string | null;
            image: string | null;
        };
    })[];
}

export interface ProductsActionsPanelProps {
    storeBase: string;
    storeId?: string;
}

export interface StoreBottomNavRegistrarProps {
    subdomain: string;
    storeId?: string;
}

export interface ReviewCardProps {
    review: ProductReview & {
        user?: {
            name: string | null;
            image: string | null;
        };
    };
}

export interface BranchListContainerProps {
    branches: Branch[];
    total: number;
    storeId: string;
    subdomain: string;
}

export interface BranchListFetcherProps {
    storeId: string;
    subdomain: string;
    searchParams: RawSearchParams;
}

export interface BranchFiltersProps {
    search: string;
    sort: string;
    isPending: boolean;
    layout: 'row' | 'grid';
    onSearchChange: (value: string) => void;
    onSortChange: (value: string) => void;
    onClearFilters: () => void;
    onLayoutChange: (layout: 'row' | 'grid') => void;
    className?: string;
}

export interface BranchCardRowProps {
    branch: Branch;
    storeId: string;
    subdomain: string;
}

export interface BranchStockSummaryProps {
    branchId: string;
    subdomain: string;
}

export interface BranchTopProductsProps {
    branchId: string;
    subdomain: string;
    limit?: number;
}

export interface BranchTransferDialogProps {
    branchId: string;
    branchName: string;
    storeId: string;
    /** Trigger element (uncontrolled mode only) */
    trigger?: React.ReactNode;
    onTransferComplete?: () => void;
    /** Controlled open state — when provided, DialogTrigger is not rendered */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

export interface CreateStoreFormDialogProps {
    /** Custom trigger button */
    trigger?: React.ReactNode;
}

export interface StorePageHeaderProps {
    subdomain: string;
}

export interface StoreSegmentConfig {
    title: string;
    label: string;
}

export interface StoreHeaderToolbarVariantContext {
    isLastVariant: boolean;
    isSimpleProductVariant: boolean;
}

export interface StoreHeaderToolbarProps {
  store: SerializedStore;
  isOwner?: boolean;
  productId?: string;
  variantId?: string;
  subdomain?: string;
  onEditCover?: () => void;
}

export interface BottomNavStoreLabels {
    back: string;
    general: string;
    products: string;
    orders: string;
    operations: string;
    createProduct: string;
    categories: string;
    branches: string;
    employees: string;
    suppliers: string;
}

export interface ShareStoreDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    subdomain: string;
    storeName?: string;
}

export interface SurchargeFieldProps {
    isPercentage: boolean;
    value: number;
    label: string;
    percentageLabel: string;
    fixedLabel: string;
    onTypeChange: (type: SurchargeType) => void;
    onValueChange: (val: number) => void;
}

export interface BranchSetupChecklistShellProps {
    title: string;
    description: string;
    labels: {
        minimize: string;
        expand: string;
        dismiss: string;
    };
    children: React.ReactNode;
}

export interface StoreAdminSidebarProps {
    subdomain: string;
    storeId?: string;
}

export interface PaymentsPageContentProps {
    storeId: string;
    branches: BranchWithPaymentMethods[];
}

export interface BranchPaymentCardProps {
    branch: BranchWithPaymentMethods;
    storeId: string;
}

