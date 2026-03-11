import {
  Archive,
  ArrowLeft,
  Boxes,
  ClipboardList,
  Download,
  History,
  LayoutDashboard,
  LayoutList,
  MapPin,
  Package,
  PackagePlus,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  PackageSearch,
  UserPlus,
  Building2,
  ShoppingBag,
} from 'lucide-react'

import type { FixedNavLabels, NavBtn, QuickActionLabels, SubNavLabels } from '@/features/stores/types/sidebar.types'

export function getFixedNavButtons(
  storesListHref: string,
  storeBase: string,
  segment: string,
  labels: FixedNavLabels,
): NavBtn[] {
  return [
    {
      icon: <ArrowLeft className="size-4.5" />,
      label: labels.back,
      href: storesListHref,
    },
    {
      icon: <LayoutDashboard className="size-4.5" />,
      label: labels.dashboard,
      href: storeBase,
      active: segment === '',
    },
    {
      icon: <Package className="size-4.5" />,
      label: labels.products,
      href: `${storeBase}/products`,
      active: segment === 'products',
    },
    {
      icon: <ClipboardList className="size-4.5" />,
      label: labels.orders,
      href: `${storeBase}/orders`,
      active: segment === 'orders',
    },
    {
      icon: <Boxes className="size-4.5" />,
      label: labels.operations,
      href: `${storeBase}/operations`,
      active: segment === 'operations',
    },
    {
      icon: <History className="size-4.5" />,
      label: labels.history,
      href: `${storeBase}/history`,
      active: segment === 'history',
    },
  ]
}

export function getSubNavButtons(
  storeBase: string,
  segment: string,
  subsegment: string,
  labels: SubNavLabels,
): NavBtn[] {
  switch (segment) {
    case 'products':
      return [
        {
          icon: <LayoutList className="size-4.5" />,
          label: labels.all,
          href: `${storeBase}/products`,
          active: subsegment === '',
        },
        {
          icon: <Tags className="size-4.5" />,
          label: labels.categories,
          href: `${storeBase}/products/categories`,
          active: subsegment === 'categories',
        },
        {
          icon: <Archive className="size-4.5" />,
          label: labels.inventory,
          href: `${storeBase}/products/inventory`,
          active: subsegment === 'inventory',
        },
      ]
    case 'operations':
      return [
        {
          icon: <MapPin className="size-4.5" />,
          label: labels.branches,
          href: `${storeBase}/operations/branches`,
          active: subsegment === 'branches',
        },
        {
          icon: <Users className="size-4.5" />,
          label: labels.employees,
          href: `${storeBase}/operations/employees`,
          active: subsegment === 'employees',
        },
        {
          icon: <Truck className="size-4.5" />,
          label: labels.suppliers,
          href: `${storeBase}/operations/suppliers`,
          active: subsegment === 'suppliers',
        },
        {
          icon: <ClipboardList className="size-4.5" />,
          label: labels.supplierOrders,
          href: `${storeBase}/operations/purchase-orders`,
          active: subsegment === 'purchase-orders',
        },
      ]
    default:
      return []
  }
}

export function getQuickActionButtons(
  storeBase: string,
  segment: string,
  callbacks: {
    onCreateProduct?: () => void
    onCreateBranch?: () => void
  } | undefined,
  labels: QuickActionLabels,
): NavBtn[] {
  const createProductBtn: NavBtn = {
    icon: <PackagePlus className="size-4.5" />,
    label: labels.createProduct,
    onClick: callbacks?.onCreateProduct,
  }

  const newSaleBtn: NavBtn = {
    icon: <ShoppingCart className="size-4.5" />,
    label: labels.newSale,
    href: `${storeBase}/orders/new`,
  }

  switch (segment) {
    case '':
      return [createProductBtn, newSaleBtn]
    case 'products':
      return [
        createProductBtn,
        {
          icon: <Tags className="size-4.5" />,
          label: labels.createCategory,
          href: `${storeBase}/products/categories/new`,
        },
        {
          icon: <PackageSearch className="size-4.5" />,
          label: labels.updateStock,
          href: `${storeBase}/products/inventory`,
        },
      ]
    case 'orders':
      return [newSaleBtn]
    case 'operations':
      return [
        {
          icon: <Building2 className="size-4.5" />,
          label: labels.addBranch,
          href: callbacks?.onCreateBranch ? undefined : `${storeBase}/operations/branches/new`,
          onClick: callbacks?.onCreateBranch,
        },
        {
          icon: <UserPlus className="size-4.5" />,
          label: labels.addEmployee,
          href: `${storeBase}/operations/employees/new`,
        },
        {
          icon: <Truck className="size-4.5" />,
          label: labels.addSupplier,
          href: `${storeBase}/operations/suppliers/new`,
        },
        {
          icon: <ShoppingBag className="size-4.5" />,
          label: labels.newSupplierOrder,
          href: `${storeBase}/operations/purchase-orders/new`,
        },
      ]
    case 'history':
      return [
        {
          icon: <Download className="size-4.5" />,
          label: labels.exportHistory,
          href: `${storeBase}/history/export`,
        },
      ]
    default:
      return []
  }
}
