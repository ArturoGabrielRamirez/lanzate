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
  /**
   * The first entry of each section repeats the section's name from the top nav
   * ("Mi tienda", "Productos"...), so the sidebar and the tabs read the same.
   */
  myStore: string
  products: string
  categories: string
  branches: string
  employees: string
  /**
   * "Cajas" (operations). Optional: `getSubNavButtons` only builds that entry
   * when the label is passed, so a caller that doesn't know about cash
   * registers (the unused `StoreAdminSidebar`) never shows it unfiltered.
   */
  cashRegisters?: string
  /** "Historial de turnos" (operations). Optional for the same reason as `cashRegisters`. */
  cashShifts?: string
  suppliers: string
  supplierOrders: string
  expiry: string
  expiryReports: string
  promotions: string
  general: string
  payments: string
  shipping: string
  pos: string
  alerts: string
  appearance: string
  legal: string
  danger: string
  /** Group headings of the settings sidebar ("Tienda", "Ventas", "Avisos"). */
  groupStore: string
  groupSales: string
  groupNotices: string
  /**
   * "Analíticas" and "Balance" (analytics), "Órdenes" and "Historial" (each one
   * the only entry of its section). Optional for the same reason as
   * `cashRegisters`: without them `getSubNavButtons` builds none of those entries.
   */
  analytics?: string
  balance?: string
  orders?: string
  history?: string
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
