"use client"

import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  BookOpen,
  CircleHelp,
  CreditCard,
  LayoutGrid,
  MessageCircle,
  Palette,
  Settings2,
  Star,
  Store,
  Trash2,
} from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { GooeySidebar } from '@/features/global/components/gooey-sidebar/gooey-sidebar'
import { CreateProductFormDialog } from '@/features/products/components/create-form/create-product-form-dialog'
import { CreateProductProvider } from '@/features/products/components/create-form/create-product-provider'
import { useCreateProductContext } from '@/features/products/hooks'
import { CreateBranchFormDialog } from '@/features/stores/components/create-branch-form/create-branch-form-dialog'
import { CreateBranchProvider, useCreateBranchContext } from '@/features/stores/components/create-branch-form/create-branch-provider'
import { SidebarSection } from '@/features/global/components/sidebar-section/sidebar-section'
import {
  getFixedNavButtons,
  getQuickActionButtons,
  getSubNavButtons,
} from '@/features/stores/constants/store-admin-sidebar.constants'

interface StoreAdminSidebarProps {
  subdomain: string
  storeId?: string
}

export function StoreAdminSidebar({ subdomain, storeId }: StoreAdminSidebarProps) {
  return (
    <CreateProductProvider>
      <CreateBranchProvider>
        <StoreAdminSidebarContent subdomain={subdomain} storeId={storeId} />
        {storeId && (
          <>
            <CreateProductFormDialog storeId={storeId} />
            <CreateBranchFormDialog storeId={storeId} />
          </>
        )}
      </CreateBranchProvider>
    </CreateProductProvider>
  )
}

function StoreAdminSidebarContent({ subdomain }: StoreAdminSidebarProps) {
  const pathname = usePathname()
  const t = useTranslations('store.sidebar')
  const { openDialog: openProductDialog } = useCreateProductContext()
  const { openDialog: openBranchDialog } = useCreateBranchContext()

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`
  const storesListHref = pathname.split(`/stores/${subdomain}`)[0] + '/stores'
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? ''
  const segments = afterBase.replace(/^\//, '').split('/')
  const segment = segments[0] ?? ''
  const subsegment = segments[1] ?? ''

  const fixedNavLabels = { back: t('back'), dashboard: t('dashboard'), products: t('products'), orders: t('orders'), operations: t('operations'), history: t('history') }
  const subNavLabels = { all: t('all'), categories: t('categories'), inventory: t('inventory'), branches: t('branches'), employees: t('employees'), suppliers: t('suppliers'), supplierOrders: t('supplierOrders') }
  const actionLabels = { createProduct: t('createProduct'), newSale: t('newSale'), createCategory: t('createCategory'), updateStock: t('updateStock'), addBranch: t('addBranch'), addEmployee: t('addEmployee'), addSupplier: t('addSupplier'), newSupplierOrder: t('newSupplierOrder'), exportHistory: t('exportHistory') }

  const subNav = getSubNavButtons(storeBase, segment, subsegment, subNavLabels)
  const quickActions = getQuickActionButtons(storeBase, segment, {
    onCreateProduct: openProductDialog,
    onCreateBranch: openBranchDialog,
  }, actionLabels)

  const navContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t('navigation')}
        buttons={getFixedNavButtons(storesListHref, storeBase, segment, fixedNavLabels)}
      />
      <AnimatePresence mode="wait">
        {subNav.length > 0 && (
          <motion.div
            key={`subnav-${segment}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <SidebarSection title={t('subNavigation')} buttons={subNav} cols={4} />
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
            transition={{ duration: 0.2, ease: 'easeOut', delay: 0.05 }}
          >
            <SidebarSection title={t('actions')} buttons={quickActions} variant="actions" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )

  const configContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t('settings')}
        buttons={[
          { icon: <Store className="size-4.5" />, label: t('general'), href: '' },
          { icon: <Palette className="size-4.5" />, label: t('appearance'), href: '' },
          { icon: <CreditCard className="size-4.5" />, label: t('payments'), href: '' },
          { icon: <Bell className="size-4.5" />, label: t('alerts'), href: '' },
          { icon: <Trash2 className="size-4.5" />, label: t('danger'), href: '' },
        ]}
      />
    </div>
  )

  const helpContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t('help')}
        buttons={[
          { icon: <BookOpen className="size-4.5" />, label: t('docs'), href: '' },
          { icon: <MessageCircle className="size-4.5" />, label: t('support'), href: '' },
          { icon: <Star className="size-4.5" />, label: t('feedback'), href: '' },
        ]}
      />
    </div>
  )

  const tabs = [
    { icon: <LayoutGrid className="h-5 w-5" />, content: navContent },
    { icon: <Settings2 className="h-5 w-5" />, content: configContent },
    { icon: <CircleHelp className="h-5 w-5" />, content: helpContent },
  ]

  return (
    <div className="hidden lg:block h-full">
      <GooeySidebar
        tabs={tabs}
        orientation="horizontal"
        size="tight"
        className="h-full"
      />
    </div>
  )
}
