export type { NavBtn } from '@/features/global/types/sidebar-nav.types'

export interface FixedNavLabels {
  back: string
  dashboard: string
  products: string
  orders: string
  operations: string
  history: string
}

export interface SubNavLabels {
  all: string
  categories: string
  inventory: string
  branches: string
  employees: string
  suppliers: string
  supplierOrders: string
}

export interface QuickActionLabels {
  createProduct: string
  newSale: string
  createCategory: string
  updateStock: string
  addBranch: string
  addEmployee: string
  addSupplier: string
  newSupplierOrder: string
  exportHistory: string
}
