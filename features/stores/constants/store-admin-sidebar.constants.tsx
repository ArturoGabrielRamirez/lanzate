import {
  ArrowLeft,
  Banknote,
  BarChart2,
  Bell,
  Boxes,
  CalendarClock,
  CircleHelp,
  Clock,
  ClipboardList,
  CreditCard,
  Download,
  History,
  LayoutDashboard,
  LayoutList,
  MapPin,
  MonitorSmartphone,
  Package,
  PackagePlus,
  Palette,
  Scale,
  ScrollText,
  Settings2,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  Tags,
  Trash2,
  Truck,
  Users,
  UserPlus,
  Building2,
  ShoppingBag,
} from 'lucide-react'
import { SiMercadopago } from 'react-icons/si'

import { STORE_SETTINGS_SECTIONS } from '@/features/stores/constants/routes'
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
    {
      icon: <BarChart2 className="size-5" />,
      label: labels.analytics,
      href: `${storeBase}/analytics`,
      active: segment === 'analytics',
      shortcut: ['6'],
    },
    {
      icon: <Settings2 className="size-5" />,
      label: labels.settings,
      href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,
      active: segment === 'settings',
      shortcut: ['7'],
    },
    {
      icon: <CircleHelp className="size-5" />,
      label: labels.guide,
      href: `${storeBase}/guide`,
      active: segment === 'guide',
      shortcut: ['8'],
    },
  ]
}

export function getSubNavButtons(
  storeBase: string,
  segment: string,
  subsegment: string,
  labels: SubNavLabels,
  subsubsegment = '',
): NavBtn[] {
  switch (segment) {
    case 'products':
      return [
        {
          icon: <LayoutList className="size-4.5" />,
          label: labels.products,
          href: `${storeBase}/products`,
          active: subsegment === '',
          shortcut: ['O'],
        },
        {
          icon: <CalendarClock className="size-4.5" />,
          label: labels.expiry,
          href: `${storeBase}/products/expiry`,
          active: subsegment === 'expiry' && subsubsegment !== 'reports',
          shortcut: ['E'],
        },
        {
          icon: <ClipboardList className="size-4.5" />,
          label: labels.expiryReports,
          href: `${storeBase}/products/expiry/reports`,
          active: subsegment === 'expiry' && subsubsegment === 'reports',
          shortcut: ['T'],
        },
        {
          icon: <Tag className="size-4.5" />,
          label: labels.promotions,
          href: `${storeBase}/products/promotions`,
          active: subsegment === 'promotions',
          shortcut: ['P'],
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
          icon: <LayoutDashboard className="size-4.5" />,
          label: labels.myStore,
          href: `${storeBase}/operations`,
          active: subsegment === '',
          shortcut: ['X'],
        },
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
        // "Cajas" and "Historial de turnos": callers filter them by href (release
        // flag + permission, see canSeeCashRegistersScreen / canSeeCashShiftsScreen),
        // never by index.
        ...(labels.cashRegisters
          ? [
              {
                icon: <Banknote className="size-4.5" />,
                label: labels.cashRegisters,
                href: `${storeBase}/operations/cash-registers`,
                active: subsegment === 'cash-registers',
                shortcut: ['C'],
              },
            ]
          : []),
        ...(labels.cashShifts
          ? [
              {
                icon: <Clock className="size-4.5" />,
                label: labels.cashShifts,
                href: `${storeBase}/operations/cash-shifts`,
                active: subsegment === 'cash-shifts',
                shortcut: ['T'],
              },
            ]
          : []),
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
    case 'orders':
      // A single entry with the section's name, so the sidebar isn't empty under
      // "Órdenes" (and the mobile toolbar keeps it a plain link: one entry).
      return labels.orders
        ? [
            {
              icon: <ClipboardList className="size-4.5" />,
              label: labels.orders,
              href: `${storeBase}/orders`,
              active: subsegment === '',
            },
          ]
        : []
    case 'history':
      return labels.history
        ? [
            {
              icon: <History className="size-4.5" />,
              label: labels.history,
              href: `${storeBase}/history`,
              active: subsegment === '',
            },
          ]
        : []
    case 'analytics':
      // Built only when the caller passes the labels (like "Cajas"): the unused
      // StoreAdminSidebar doesn't, so it never shows them. "Balance" is behind
      // the cash-registers release flag + can_view_reports: callers filter it
      // by href (see canSeeBalance), never by index.
      return [
        ...(labels.analytics
          ? [
              {
                icon: <BarChart2 className="size-4.5" />,
                label: labels.analytics,
                href: `${storeBase}/analytics`,
                active: subsegment === '',
              },
            ]
          : []),
        ...(labels.balance
          ? [
              {
                icon: <Scale className="size-4.5" />,
                label: labels.balance,
                href: `${storeBase}/analytics/balance`,
                active: subsegment === 'balance',
              },
            ]
          : []),
      ]
    case 'settings':
      return [
        { icon: <SlidersHorizontal className="size-4.5" />, label: labels.general,    href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`,    active: subsegment === STORE_SETTINGS_SECTIONS.GENERAL,                                    shortcut: ['G'] },
        { icon: <CreditCard className="size-4.5" />,        label: labels.payments,   href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.PAYMENTS}`,   active: subsegment === STORE_SETTINGS_SECTIONS.PAYMENTS && subsubsegment === '',          shortcut: ['C'] },
        { icon: <SiMercadopago className="size-5 text-[#009EE3]" />, label: labels.mpAccount, href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.PAYMENTS}/mp-account`, active: subsegment === STORE_SETTINGS_SECTIONS.PAYMENTS && subsubsegment === 'mp-account', shortcut: ['K'] },
        { icon: <MonitorSmartphone className="size-4.5" />, label: labels.pos,        href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.POS}`,        active: subsegment === STORE_SETTINGS_SECTIONS.POS,                                        shortcut: ['O'] },
        { icon: <Bell className="size-4.5" />,              label: labels.alerts,     href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.ALERTS}`,     active: subsegment === STORE_SETTINGS_SECTIONS.ALERTS,                                     shortcut: ['Q'] },
        { icon: <Palette className="size-4.5" />,           label: labels.appearance, href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.APPEARANCE}`, active: subsegment === STORE_SETTINGS_SECTIONS.APPEARANCE,                                 shortcut: ['V'] },
        { icon: <ScrollText className="size-4.5" />,        label: labels.legal,      href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.LEGAL}`,      active: subsegment === STORE_SETTINGS_SECTIONS.LEGAL,                                      shortcut: ['L'] },
        { icon: <Trash2 className="size-4.5" />,            label: labels.danger,     href: `${storeBase}/settings/${STORE_SETTINGS_SECTIONS.DANGER}`,     active: subsegment === STORE_SETTINGS_SECTIONS.DANGER,                                     shortcut: ['Z'] },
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
    onInviteEmployee?: () => void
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
          onClick: callbacks?.onInviteEmployee,
          shortcut: ['I'],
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
