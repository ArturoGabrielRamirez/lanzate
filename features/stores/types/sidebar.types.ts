import type * as React from 'react'

export interface NavBtn {
  icon: React.ReactNode
  label: string
  href?: string
  onClick?: () => void
  active?: boolean
}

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
