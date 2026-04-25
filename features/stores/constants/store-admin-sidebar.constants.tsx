import {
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
      icon: <ArrowLeft className="size-5" />,
      label: labels.back,
      href: storesListHref,
      shortcut: ['0'],
    },
    {
      icon: <LayoutDashboard className="size-5" />,
      label: labels.dashboard,
      href: storeBase,
      active: segment === '',
      shortcut: ['1'],
    },
    {
      icon: <Package className="size-5" />,
      label: labels.products,
      href: `${storeBase}/products`,
      active: segment === 'products',
      shortcut: ['2'],
    },
    {
      icon: <ClipboardList className="size-5" />,
      label: labels.orders,
      href: `${storeBase}/orders`,
      active: segment === 'orders',
      shortcut: ['3'],
    },
    {
      icon: <Boxes className="size-5" />,
      label: labels.operations,
      href: `${storeBase}/operations/branches`,
      active: segment === 'operations',
      shortcut: ['4'],
    },
    {
      icon: <History className="size-5" />,
      label: labels.history,
      href: `${storeBase}/history`,
      active: segment === 'history',
      shortcut: ['5'],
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
          shortcut: ['F'],
        },
        {
          icon: <Tags className="size-4.5" />,
          label: labels.categories,
          href: `${storeBase}/products/categories`,
          active: subsegment === 'categories',
          shortcut: ['G'],
        },
      ]
    case 'operations':
      return [
        {
          icon: <MapPin className="size-4.5" />,
          label: labels.branches,
          href: `${storeBase}/operations/branches`,
          active: subsegment === 'branches',
          shortcut: ['S'],
        },
        {
          icon: <Users className="size-4.5" />,
          label: labels.employees,
          href: `${storeBase}/operations/employees`,
          active: subsegment === 'employees',
          shortcut: ['L'],
        },
        {
          icon: <Truck className="size-4.5" />,
          label: labels.suppliers,
          href: `${storeBase}/operations/suppliers`,
          active: subsegment === 'suppliers',
          shortcut: ['V'],
        },
        {
          icon: <ClipboardList className="size-4.5" />,
          label: labels.supplierOrders,
          href: `${storeBase}/operations/purchase-orders`,
          active: subsegment === 'purchase-orders',
          shortcut: ['U'],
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
    shortcut: ['C'],
  }

  const newSaleBtn: NavBtn = {
    icon: <ShoppingCart className="size-4.5" />,
    label: labels.newSale,
    href: '/new-sale',
    shortcut: ['N'],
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
          disabled: true,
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
          shortcut: ['B'],
        },
        {
          icon: <UserPlus className="size-4.5" />,
          label: labels.addEmployee,
          disabled: true,
        },
        {
          icon: <Truck className="size-4.5" />,
          label: labels.addSupplier,
          disabled: true,
        },
        {
          icon: <ShoppingBag className="size-4.5" />,
          label: labels.newSupplierOrder,
          disabled: true,
        },
      ]
    case 'history':
      return [
        {
          icon: <Download className="size-4.5" />,
          label: labels.exportHistory,
          disabled: true,
        },
      ]
    default:
      return []
  }
}
