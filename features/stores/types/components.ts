/**
 * Store Component Types
 *
 * Props interfaces for store-related components.
 */


import type { StoreCashSettingsRow } from '@/features/cash-registers/types/cash-registers.types';
import type { SectionTopNavItem } from '@/features/global/types/section-top-nav.types';
import type { BranchStockResolutionInput, SerializedBranch } from '@/features/stores/types/branch';
import type { RawSearchParams } from '@/features/stores/types/branch-listing.types';
import type { BranchWithPaymentMethods } from '@/features/stores/types/branch-payment-methods.types';
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types';
import type { PosCheckoutSettingsRow, PosPermissionsSettingsRow, PosDisplaySettingsRow } from '@/features/stores/types/pos-settings.types';
import type { ProductWithRelations, SerializedStore, SerializedVariant } from '@/features/stores/types/store';

import type { AccountType, ProductReview, SurchargeType } from '@prisma/client';
import type React from 'react';

export type { SerializedVariant };

export interface StoreAccessDeniedProps {
  storeName: string;
  backHref: string;
}

export interface InviteEmployeeDialogWrapperProps {
  storeId: string;
  subdomain: string;
}

export interface CreateStoreFormProps {
    className?: string;
}

export interface CreateStoreButtonProps {
    /** Optional className for styling customization */
    className?: string;
    /** Whether the button is disabled */
    disabled?: boolean;
    /** Optional DOM id — e.g. so the onboarding tour can target this specific instance */
    id?: string;
}

export interface FirstStoreCTAProps {
    /** Current number of stores the user has */
    currentStoreCount: number;
    /** User's account type (FREE, PRO, ENTERPRISE) */
    accountType: AccountType;
    /** Position in the grid, used to stagger the entrance animation */
    index?: number;
    /** Delay multiplier applied per index for the entrance animation */
    animationDelay?: number;
}

export interface StoreDetailProps {
    store: SerializedStore;
    products?: ProductWithRelations[];
    productCount?: number;
    branchCount?: number;
}

export interface StoresListProps {
    stores: import('@/features/employees/types/employee.types').UserStoreItem[];
    accountType: AccountType;
    totalCount: number;
}

export interface StoresListSkeletonProps {
    storeCards?: number;
}

export interface DeleteStoreButtonProps {
    store: SerializedStore;
}

export interface DeleteBranchDialogProps {
    branchId: string;
    storeId: string;
    branchName: string;
    /** Store subdomain — used to build the "view products" link in the stock summary (stock step). */
    subdomain: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Called after a successful delete — e.g. redirect away from a branch detail page. */
    onDeleted?: () => void;
}

export type DeleteBranchStep = "loading" | "lastBranch" | "hasOpenOrders" | "hasCashBlockers" | "chooseMain" | "warning" | "stock";
/** What the user picked for the stock, or nothing yet. The options come from the type the server takes, so a new one shows up here too. */
export type DeleteBranchStockChoice = BranchStockResolutionInput["type"] | null;

export interface StoreComingSoonProps {
    title: string
    description?: string
}

export interface StoreHeaderBarProps {
    subdomain: string;
    notificationsData?: import('@/features/stores/types/notifications.types').StoreNotificationsData;
}

export interface CreateStoreFormContentProps {
    /** Called once the store was created, before the form is reset: its logo and banner are kept. */
    onCreated?: () => void;
}

export interface StoreHeaderVisualProps {
    store: SerializedStore;
    isOwner?: boolean;
    productId?: string;
    subdomain?: string;
    notificationsData?: import('@/features/stores/types/notifications.types').StoreNotificationsData;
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
    /** Number of currently running (not scheduled, not expired) sale events */
    runningEventsCount: number;
    /** Count of active batches that are expired or near expiry */
    expiryAlertCount: number;
    /** MP quick-action card href — mp-account if connected, payments settings otherwise */
    mpHref: string;
}

export interface AdminCardProps {
    icon: React.ComponentType<{ className?: string }>;
    iconVariant?: import('@/features/global/types/item.types').ItemIconVariant;
    title: string;
    subtitle: string;
    href?: string;
    disabled?: boolean;
    className?: string;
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
    labels: Pick<BottomNavStoreLabels, "products" | "categories">;
}

export interface OperationsActionsPanelProps {
    storeBase: string;
    labels: Pick<BottomNavStoreLabels, "home" | "branches" | "cashRegisters" | "suppliers" | "supplierOrders">;
    /** Show the "Cajas" entry: release flag + permission, decided by the registrar (canSeeCashRegistersScreen). */
    showCashRegisters?: boolean;
}

export interface SettingsActionsPanelProps {
    storeBase: string;
    labels: Pick<BottomNavStoreLabels, "history" | "generalSettings" | "paymentSettings" | "posSettings" | "legalSettings">;
}

export interface BuildStoreNavConfigOptions {
    labels: BottomNavStoreLabels;
    /** Show the "Cajas" entry of the operations panel (default: hidden). */
    showCashRegisters?: boolean;
}

export interface StoreFloatingNavRegistrarProps {
    subdomain: string;
    storeId?: string;
    /** Access context of the viewer, to decide the permission-gated sections and links. */
    accessContext?: import('@/features/employees/types/employee.types').SidebarAccessContext;
}

/** @deprecated The old bottom bar's registrar (unused, pending deletion — see agent-os/refactor-log.md §6). */
export type StoreBottomNavRegistrarProps = StoreFloatingNavRegistrarProps;

export interface ReviewCardProps {
    review: ProductReview & {
        user?: {
            name: string | null;
            image: string | null;
        };
    };
}

export interface BranchListContainerProps {
    branches: SerializedBranch[];
    total: number;
    storeId: string;
    subdomain: string;
    /** Whether the current user can manage stock (gates the transfer-stock trigger) */
    canManageStock?: boolean;
}

export interface BranchListFetcherProps {
    storeId: string;
    subdomain: string;
    searchParams: RawSearchParams;
    /** Whether the current user can manage stock (gates the transfer-stock trigger) */
    canManageStock?: boolean;
}

export interface BranchFiltersProps {
    className?: string;
    storeId?: string;
    /** Account type for gate limit checking */
    accountType?: AccountType;
    /** Current branch count for gate limit checking */
    currentBranchCount?: number;
}

export interface BranchCardRowProps {
    branch: SerializedBranch;
    storeId: string;
    subdomain: string;
    /** Whether the current user can manage stock (gates the transfer-stock trigger) */
    canManageStock?: boolean;
}

export interface BranchStockSummaryProps {
    branchId: string;
    storeId: string;
    subdomain: string;
}

export interface BranchTopProductsProps {
    branchId: string;
    subdomain: string;
    limit?: number;
    showHeader?: boolean;
}

export interface CreateStoreFormDialogProps {
    /** Custom trigger button */
    trigger?: React.ReactNode;
}

export interface StoreSegmentConfig {
    title: string;
    label: string;
}

export interface StoreHeaderToolbarVariantContext {
    isLastVariant: boolean;
    isSimpleProductVariant: boolean;
    sku: string;
}

export interface StoreHeaderToolbarProps {
  store: SerializedStore;
  isOwner?: boolean;
  productId?: string;
  variantId?: string;
  subdomain?: string;
  onEditCover?: () => void;
  notificationsData?: import('@/features/stores/types/notifications.types').StoreNotificationsData;
}

export interface BottomNavStoreLabels {
    back: string;
    general: string;
    home: string;
    myStore: string;
    products: string;
    orders: string;
    operations: string;
    categories: string;
    branches: string;
    cashRegisters: string;
    suppliers: string;
    supplierOrders: string;
    settings: string;
    history: string;
    generalSettings: string;
    paymentSettings: string;
    posSettings: string;
    /** Label for the legal settings nav entry */
    legalSettings: string;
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
    typeAriaLabel: string;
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
    /** Scopes the "don't show again" dismissal to this specific branch (and store), so dismissing one branch's card never silences another. */
    dismissKey: string;
    children: React.ReactNode;
}

/** A store tab before the permission filter: `visible` says whether this person can see the section. */
export interface StoreTopNavItem extends SectionTopNavItem {
    visible: boolean;
}

export interface StoreNotifierButtonProps {
    notificationsData: import('@/features/stores/types/notifications.types').StoreNotificationsData;
    subdomain: string;
    storeId: string;
}

export interface StoreTopNavProps {
    subdomain: string;
    accessContext?: import('@/features/employees/types/employee.types').SidebarAccessContext;
}

export interface StorePageBlueprintFrameProps {
    subdomain: string;
    children: React.ReactNode;
}

export interface StoreSideNavProps {
    subdomain: string;
    /** Store id, for the entries behind a per-store release flag (today only "Cajas"). Without it those entries stay hidden. */
    storeId?: string;
    /** Optional access context for employee permission-based nav filtering. When absent or isOwner: true, all sections are shown. */
    accessContext?: import('@/features/employees/types/employee.types').SidebarAccessContext;
}

export interface StoreAdminSidebarProps {
    subdomain: string;
    storeId?: string;
    /** Optional access context for employee permission-based nav filtering. When absent or isOwner: true, all sections are shown. */
    accessContext?: import('@/features/employees/types/employee.types').SidebarAccessContext;
}

export interface PaymentSettingsCardProps {
    storeId: string;
    subdomain: string;
    checkoutSettings: CheckoutSettingsRow;
    branches: BranchWithPaymentMethods[];
}

export interface ShippingSettingsCardProps {
    storeId: string;
    checkoutSettings: CheckoutSettingsRow;
}

export interface ReservationDeadlinesCardProps {
    storeId: string;
    checkoutSettings: CheckoutSettingsRow;
}

export interface BranchPaymentCardProps {
    branch: BranchWithPaymentMethods;
    storeId: string;
    subdomain: string;
}

export interface PosCheckoutCardProps {
    storeId: string;
    settings: PosCheckoutSettingsRow;
}

export interface PosPermissionsCardProps {
    storeId: string;
    settings: PosPermissionsSettingsRow;
}

export interface PosDisplayCardProps {
    storeId: string;
    settings: PosDisplaySettingsRow;
}

export interface TaxRateCardProps {
    storeId: string;
    initialTaxRate: number;
}

export interface MinimumsTaxesCardProps {
    storeId: string;
    checkoutSettings: CheckoutSettingsRow;
    initialTaxRate: TaxRateCardProps['initialTaxRate'];
}

export interface AlertSettingsContentProps {
    storeId: string;
    settings: import('@/features/stores/types/alert-settings.types').AlertSettingsRow;
}

export interface AlertCardProps {
    icon: React.ReactNode;
    title: string;
    enabled: boolean;
    isPending: boolean;
    toggleLabel: string;
    toggleDesc: string;
    toggleChecked: boolean;
    onToggle: (v: boolean) => void;
    masterDisabled: boolean;
    children?: React.ReactNode;
}

export interface EmailFieldProps {
    label: string;
    placeholder: string;
    value: string;
    onChange: (v: string) => void;
    disabled: boolean;
}

export interface LimitToggleRowProps {
    label: string;
    description: string;
    enabled: boolean;
    value: number | null;
    onEnabledChange: (v: boolean) => void;
    onValueChange: (v: number | null) => void;
    isPending: boolean;
    tooltip?: string;
    min?: number;
    step?: number;
}

export interface PaymentsPaymentSettingsSectionProps {
    storeId: string;
    subdomain: string;
}

export interface PaymentsShippingSettingsSectionProps {
    storeId: string;
}

export interface PaymentsMinimumsTaxesSectionProps {
    storeId: string;
}

export interface PaymentsBranchesSectionProps {
    storeId: string;
    subdomain: string;
}

export interface PosSectionProps {
    storeId: string;
}

export interface PosCashCardProps {
    storeId: string;
    settings: StoreCashSettingsRow;
}

export interface BranchEditButtonProps {
    branchId: string;
    storeId: string;
    initialStep: number;
    ctaLabel: string;
}

export interface EmployeeStoreHomeProps {
    subdomain: string;
    permissions: import('@/features/employees/types').StoreEmployeePermissions;
}
