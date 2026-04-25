"use client"

import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  BookOpen,
  CircleHelp,
  CreditCard,
  LayoutGrid,
  Lightbulb,
  MessageCircle,
  Palette,
  Settings2,
  Star,
  Store,
  Trash2,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import * as React from 'react'

import { GooeySidebar } from '@/features/global/components/gooey-sidebar/gooey-sidebar'
import { SidebarSection } from '@/features/global/components/sidebar-section/sidebar-section'
import { CreateProductFormDialog } from '@/features/products/components/create-form/create-product-form-dialog'
import { CreateProductProvider } from '@/features/products/components/create-form/create-product-provider'
import { useCreateProductContext } from '@/features/products/hooks'
import { CreateBranchFormDialog } from '@/features/stores/components/create-branch-form/create-branch-form-dialog'
import { CreateBranchProvider, useCreateBranchContext } from '@/features/stores/components/create-branch-form/create-branch-provider'
import {
  getFixedNavButtons,
  getQuickActionButtons,
  getSubNavButtons,
} from '@/features/stores/constants/store-admin-sidebar.constants'
import { usePathname } from '@/i18n/navigation'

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

  const activeTabFromRoute = segment === 'settings' ? 1 : (['support', 'docs', 'feedback'].includes(segment) ? 2 : 0)
  const [activeTab, setActiveTab] = React.useState(activeTabFromRoute)
  React.useEffect(() => { setActiveTab(activeTabFromRoute) }, [activeTabFromRoute])

  const fixedNavLabels = { back: t('back'), dashboard: t('dashboard'), products: t('products'), orders: t('orders'), operations: t('operations'), history: t('history') }
  const subNavLabels = { all: t('all'), categories: t('categories'), branches: t('branches'), employees: t('employees'), suppliers: t('suppliers'), supplierOrders: t('supplierOrders') }
  const actionLabels = { createProduct: t('createProduct'), newSale: t('newSale'), createCategory: t('createCategory'), addBranch: t('addBranch'), addEmployee: t('addEmployee'), addSupplier: t('addSupplier'), newSupplierOrder: t('newSupplierOrder'), exportHistory: t('exportHistory') }

  // Listen for keyboard shortcut events dispatched by StoreKeyboardShortcutsProvider
  React.useEffect(() => {
    const onCreateProduct = () => openProductDialog()
    const onCreateBranch = () => openBranchDialog()
    document.addEventListener('store:action:createProduct', onCreateProduct)
    document.addEventListener('store:action:createBranch', onCreateBranch)
    return () => {
      document.removeEventListener('store:action:createProduct', onCreateProduct)
      document.removeEventListener('store:action:createBranch', onCreateBranch)
    }
  }, [openProductDialog, openBranchDialog])

  const subNav = getSubNavButtons(storeBase, segment, subsegment, subNavLabels)
  const quickActions = getQuickActionButtons(storeBase, segment, {
    onCreateProduct: openProductDialog,
    onCreateBranch: openBranchDialog,
  }, actionLabels)

  const navContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t('myStore')}
        icon={<Store className="size-3.5" />}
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
            <SidebarSection title={t('actions')} buttons={quickActions} variant="actions" icon={<Lightbulb className='size-3.5'/>} />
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
          { icon: <Palette className="size-4.5" />, label: t('appearance'), disabled: true },
          { icon: <CreditCard className="size-4.5" />, label: t('payments'), disabled: true },
          { icon: <Bell className="size-4.5" />, label: t('alerts'), disabled: true },
          { icon: <Trash2 className="size-4.5" />, label: t('danger'), href: `${storeBase}/settings/danger`, shortcut: ['1'] },
        ]}
      />
    </div>
  )

  const helpContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t('help')}
        buttons={[
          { icon: <BookOpen className="size-4.5" />, label: t('docs'), disabled: true },
          { icon: <MessageCircle className="size-4.5" />, label: t('support'), href: `${storeBase}/support`, shortcut: ['1'] },
          { icon: <Star className="size-4.5" />, label: t('feedback'), disabled: true },
        ]}
      />
    </div>
  )

  const tabs = [
    { icon: <LayoutGrid className="h-5 w-5" />, content: navContent, shortcutKey: 'M' },
    { icon: <Settings2 className="h-5 w-5" />, content: configContent, shortcutKey: 'J' },
    { icon: <CircleHelp className="h-5 w-5" />, content: helpContent, shortcutKey: 'R' },
  ]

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
  )
}
