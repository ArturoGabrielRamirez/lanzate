export type { NavBtn } from '@/features/global/types/sidebar-nav.types'

export interface FixedNavLabels {
  back: string
  dashboard: string
  products: string
  orders: string
  operations: string
  history: string
  analytics: string
  settings: string
  guide: string
}

export interface SubNavLabels {
  home: string
  all: string
  categories: string
  branches: string
  employees: string
  /**
   * "Cajas" (operations). Optional: `getSubNavButtons` only builds that entry
   * when the label is passed, so a caller that doesn't know about cash
   * registers (the unused `StoreAdminSidebar`) never shows it unfiltered.
   */
  cashRegisters?: string
  suppliers: string
  supplierOrders: string
  expiry: string
  expiryReports: string
  promotions: string
  general: string
  payments: string
  mpAccount: string
  pos: string
  alerts: string
  appearance: string
  legal: string
  danger: string
  /**
   * "Resumen" and "Balance" (analytics). Optional for the same reason as
   * `cashRegisters`: without them `getSubNavButtons` builds no analytics entries.
   */
  analyticsOverview?: string
  balance?: string
}

export interface QuickActionLabels {
  createProduct: string
  newSale: string
  createCategory: string
  addBranch: string
  addEmployee: string
  addSupplier: string
  newSupplierOrder: string
  exportHistory: string
}

/** Labels of the store's floating toolbar (mobile nav). */
export interface StoreFloatingNavLabels {
  myStore: string;
  products: string;
  orders: string;
  history: string;
  analytics: string;
  settings: string;
  newSale: string;
  subNav: SubNavLabels;
}
