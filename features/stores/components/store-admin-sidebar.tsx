"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  BookOpen,
  CircleHelp,
  CreditCard,
  LayoutGrid,
  Lightbulb,
  MessageCircle,
  MonitorSmartphone,
  Palette,
  ScrollText,
  Settings2,
  SlidersHorizontal,
  Star,
  Store,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { InviteEmployeeDialog } from "@/features/employees/components/invite-employee-dialog";
import { InviteEmployeeProvider, useInviteEmployeeContext } from "@/features/employees/components/invite-employee-provider";
import type { SidebarAccessContext, StoreEmployeePermissions } from "@/features/employees/types/employee.types";
import { GooeySidebar } from "@/features/global/components/gooey-sidebar/gooey-sidebar";
import { SidebarSection } from "@/features/global/components/sidebar-section/sidebar-section";
import { CreateProductFormDialog } from "@/features/products/components/create-form/create-product-form-dialog";
import { CreateProductProvider } from "@/features/products/components/create-form/create-product-provider";
import { useCreateProductContext } from "@/features/products/hooks";
import { CreateBranchFormDialog } from "@/features/stores/components/create-branch-form/create-branch-form-dialog";
import {
  CreateBranchProvider,
  useCreateBranchContext,
} from "@/features/stores/components/create-branch-form/create-branch-provider";
import { STORE_SETTINGS_SECTIONS } from "@/features/stores/constants/routes";
import {
  getFixedNavButtons,
  getQuickActionButtons,
  getSubNavButtons,
} from "@/features/stores/constants/store-admin-sidebar.constants";
import type { InviteEmployeeDialogWrapperProps, StoreAdminSidebarProps } from "@/features/stores/types/components";
import type { NavBtn } from "@/features/stores/types/sidebar.types";
import { usePathname } from "@/i18n/navigation";

/**
 * Returns true if the user has access to a section.
 * Owners always have access. Employees must have at least one of the given permissions.
 * When no accessContext is provided (e.g. during initial load), defaults to showing everything.
 */
function canSeeSection(
  accessContext: SidebarAccessContext | undefined,
  permissions: (keyof StoreEmployeePermissions)[],
): boolean {
  if (!accessContext || accessContext.isOwner) return true;
  return permissions.some((p) => accessContext.permissions[p]);
}

export function StoreAdminSidebar({
  subdomain,
  storeId,
  accessContext,
}: StoreAdminSidebarProps) {
  return (
    <CreateProductProvider>
      <CreateBranchProvider>
        <InviteEmployeeProvider>
          <StoreAdminSidebarContent subdomain={subdomain} storeId={storeId} accessContext={accessContext} />
          {storeId && (
            <>
              <CreateProductFormDialog storeId={storeId} />
              <CreateBranchFormDialog storeId={storeId} />
              <InviteEmployeeDialogWrapper storeId={storeId} subdomain={subdomain} />
            </>
          )}
        </InviteEmployeeProvider>
      </CreateBranchProvider>
    </CreateProductProvider>
  );
}

function InviteEmployeeDialogWrapper({ storeId, subdomain }: InviteEmployeeDialogWrapperProps) {
  const { isOpen, closeDialog } = useInviteEmployeeContext();
  return (
    <InviteEmployeeDialog
      storeId={storeId}
      subdomain={subdomain}
      open={isOpen}
      onOpenChange={(open) => { if (!open) closeDialog(); }}
    />
  );
}

function StoreAdminSidebarContent({ subdomain, storeId, accessContext }: StoreAdminSidebarProps) {
  const pathname = usePathname();
  const t = useTranslations("store.sidebar");
  const { openDialog: openProductDialog } = useCreateProductContext();
  const { openDialog: openBranchDialog } = useCreateBranchContext();
  const { openDialog: openInviteDialog } = useInviteEmployeeContext();

  const storeBase =
    pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const storesListHref = pathname.split(`/stores/${subdomain}`)[0] + "/stores";
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segments = afterBase.replace(/^\//, "").split("/");
  const segment = segments[0] ?? "";
  const subsegment = segments[1] ?? "";

  const activeTabFromRoute = ["support", "docs", "feedback"].includes(segment)
    ? 2
    : 0;
  const [activeTab, setActiveTab] = React.useState(activeTabFromRoute);
  React.useEffect(() => {
    setActiveTab(activeTabFromRoute);
  }, [activeTabFromRoute]);

  // Permission-based visibility flags
  const showProducts = canSeeSection(accessContext, [
    "can_create_products",
    "can_update_products",
    "can_manage_stock",
  ]);
  const showOrders = canSeeSection(accessContext, [
    "can_create_orders",
    "can_update_orders",
  ]);
  const showOperations = canSeeSection(accessContext, [
    "can_manage_branches",
    "can_manage_employees",
  ]);
  const showAnalytics = canSeeSection(accessContext, ["can_view_reports"]);
  const showSettings = canSeeSection(accessContext, ["can_manage_store"]);
  const showPromotions = canSeeSection(accessContext, ["can_manage_promotions"]);

  const fixedNavLabels = {
    back: t("back"),
    dashboard: t("dashboard"),
    products: t("products"),
    orders: t("orders"),
    operations: t("operations"),
    history: t("history"),
    analytics: t("analytics"),
    settings: t("settings"),
    guide: t("guide"),
  };
  const subNavLabels = {
    myStore: t("myStore"),
    products: t("products"),
    categories: t("categories"),
    branches: t("branches"),
    employees: t("employees"),
    suppliers: t("suppliers"),
    supplierOrders: t("supplierOrders"),
    expiry: t("expiry"),
    expiryReports: t("expiryReports"),
    promotions: t("promotions"),
    general: t("general"),
    payments: t("payments"),
    shipping: t("shipping"),
    pos: t("pos"),
    alerts: t("alerts"),
    appearance: t("appearance"),
    legal: t("legal"),
    danger: t("danger"),
    groupStore: t("groupStore"),
    groupSales: t("groupSales"),
    groupNotices: t("groupNotices"),
  };
  const actionLabels = {
    createProduct: t("createProduct"),
    newSale: t("newSale"),
    createCategory: t("createCategory"),
    addBranch: t("addBranch"),
    addEmployee: t("addEmployee"),
    addSupplier: t("addSupplier"),
    newSupplierOrder: t("newSupplierOrder"),
    exportHistory: t("exportHistory"),
  };

  React.useEffect(() => {
    const onCreateProduct = () => openProductDialog()
    const onCreateBranch = () => openBranchDialog()
    const onInviteEmployee = () => openInviteDialog()
    document.addEventListener('store:action:createProduct', onCreateProduct)
    document.addEventListener('store:action:createBranch', onCreateBranch)
    document.addEventListener('store:action:inviteEmployee', onInviteEmployee)
    return () => {
      document.removeEventListener('store:action:createProduct', onCreateProduct)
      document.removeEventListener('store:action:createBranch', onCreateBranch)
      document.removeEventListener('store:action:inviteEmployee', onInviteEmployee)
    }
  }, [openProductDialog, openBranchDialog, openInviteDialog])

  // Fixed nav: filter items based on employee permissions
  // Order: back(0), dashboard(1), products(2), orders(3), operations(4), history(5), analytics(6), settings(7)
  const allFixedNav = getFixedNavButtons(storesListHref, storeBase, segment, fixedNavLabels);
  const fixedNav = allFixedNav.filter((_: NavBtn, idx: number) => {
    if (idx === 2) return showProducts;
    if (idx === 3) return showOrders;
    if (idx === 4) return showOperations;
    if (idx === 6) return showAnalytics;
    if (idx === 7) return showSettings;
    return true; // back, dashboard, history always visible
  });

  // Sub-nav: for operations, filter branches/employees based on permissions
  // Index map (operations): branches(0), employees(1), suppliers(2), purchase-orders(3)
  // Index map (products): all(0), expiry(1), expiry reports(2), promotions(3), categories(4)
  const allSubNav = getSubNavButtons(storeBase, segment, subsegment, subNavLabels);
  const subNav = segment === 'operations'
    ? allSubNav.filter((_: NavBtn, idx: number) => {
        if (idx === 0) return canSeeSection(accessContext, ['can_manage_branches']);
        if (idx === 1) return canSeeSection(accessContext, ['can_manage_employees']);
        return true;
      })
    : segment === 'products'
    ? allSubNav.filter((_: NavBtn, idx: number) => {
        if (idx === 1) return canSeeSection(accessContext, ['can_manage_stock']);
        if (idx === 2) return canSeeSection(accessContext, ['can_manage_stock', 'can_approve_batch_adjustments']);
        if (idx === 3) return showPromotions;
        return true;
      })
    : allSubNav;

  // Quick actions: filter based on permissions
  const allQuickActions = getQuickActionButtons(storeBase, segment, {
    onCreateProduct: openProductDialog,
    onCreateBranch: openBranchDialog,
    onInviteEmployee: openInviteDialog,
  }, actionLabels);
  const quickActions = allQuickActions.filter((btn: NavBtn) => {
    if (btn.label === actionLabels.createProduct) return showProducts;
    if (btn.label === actionLabels.addBranch) return canSeeSection(accessContext, ['can_manage_branches']);
    if (btn.label === actionLabels.addEmployee) return canSeeSection(accessContext, ['can_manage_employees']);
    return true;
  });

  const navContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t("myStore")}
        icon={<Store className="size-3.5" />}
        buttons={fixedNav}
      />
      <AnimatePresence mode="wait">
        {subNav.length > 0 && (
          <motion.div
            key={`subnav-${segment}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <SidebarSection
              title={t("subNavigation")}
              buttons={subNav}
              cols={4}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {quickActions.length > 0 && (
          <motion.div
            key={`actions-${segment}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: "easeOut", delay: 0.05 }}
          >
            <SidebarSection
              title={t("actions")}
              buttons={quickActions}
              variant="actions"
              icon={<Lightbulb className="size-3.5" />}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  const configContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t("settings")}
        icon={<Settings2 className="size-3.5" />}
        buttons={[
          {
            icon: <SlidersHorizontal className="size-4.5" />,
            label: t("general"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
            active: subsegment === STORE_SETTINGS_SECTIONS.GENERAL,
            shortcut: ["G"],
          },
          {
            icon: <CreditCard className="size-4.5" />,
            label: t("payments"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.PAYMENTS}`,
            active: subsegment === STORE_SETTINGS_SECTIONS.PAYMENTS,
            shortcut: ["C"],
          },
          {
            icon: <MonitorSmartphone className="size-4.5" />,
            label: t("pos"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.POS}`,
            active: subsegment === STORE_SETTINGS_SECTIONS.POS,
            shortcut: ["O"],
          },
          {
            icon: <Bell className="size-4.5" />,
            label: t("alerts"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.ALERTS}`,
            active: subsegment === STORE_SETTINGS_SECTIONS.ALERTS,
            shortcut: ["Q"],
          },
          {
            icon: <Palette className="size-4.5" />,
            label: t("appearance"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.APPEARANCE}`,
            active: subsegment === STORE_SETTINGS_SECTIONS.APPEARANCE,
            shortcut: ["V"],
          },
          {
            icon: <ScrollText className="size-4.5" />,
            label: t("legal"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.LEGAL}`,
            active: subsegment === STORE_SETTINGS_SECTIONS.LEGAL,
            shortcut: ["L"],
          },
          {
            icon: <Trash2 className="size-4.5" />,
            label: t("danger"),
            href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.DANGER}`,
            shortcut: ["Z"],
          },
        ]}
      />
    </div>
  );

  const helpContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t("help")}
        icon={<CircleHelp className="size-3.5" />}
        buttons={[
          {
            icon: <CircleHelp className="size-4.5" />,
            label: t("guide"),
            href: `${storeBase}/guide`,
            active: segment === 'guide',
            shortcut: ["9"],
          },
          {
            icon: <BookOpen className="size-4.5" />,
            label: t("docs"),
            disabled: true,
          },
          {
            icon: <MessageCircle className="size-4.5" />,
            label: t("support"),
            href: `${storeBase}/support`,
            shortcut: ["1"],
          },
          {
            icon: <Star className="size-4.5" />,
            label: t("feedback"),
            disabled: true,
          },
        ]}
      />
    </div>
  );

  const tabs = [
    {
      icon: <LayoutGrid className="h-5 w-5" />,
      content: navContent,
      shortcutKey: "M",
    },
    {
      icon: <Settings2 className="h-5 w-5" />,
      content: configContent,
      shortcutKey: "J",
    },
    {
      icon: <CircleHelp className="h-5 w-5" />,
      content: helpContent,
      shortcutKey: "R",
    },
  ];

  return (
    <div className="hidden lg:block h-full">
      <GooeySidebar
        tabs={tabs}
        orientation="horizontal"
        size="tight"
        className="h-full"
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />
    </div>
  );
}
