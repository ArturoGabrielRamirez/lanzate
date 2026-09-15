"use client"

import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  ArrowLeft,
  Bell,
  BookOpen,
  CircleHelp,
  Clock,
  CreditCard,
  Globe,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  MessageCircle,
  Package,
  Palette,
  Settings2,
  Shield,
  ShieldAlert,
  Smartphone,
  Star,
  User,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { GooeySidebar } from '@/features/global/components/gooey-sidebar/gooey-sidebar'
import { SidebarSection } from '@/features/global/components/sidebar-section/sidebar-section'
import { PROFILE_LEADING_SLASH_REGEX } from '@/features/profile/constants'
import type { NavBtn } from '@/features/profile/types'
import { usePathname, useRouter } from '@/i18n/navigation'

export function ProfileAdminSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const t = useTranslations('profile.sidebar')

  const profileBase = pathname.split('/profile')[0] + '/profile'
  const dashboardHref = pathname.split('/profile')[0] + '/dashboard'
  const afterBase = pathname.split('/profile')[1] ?? ''
  const segment = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, '').split('/')[0] ?? ''
  const subSegment = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, '').split('/')[1] ?? ''

  const getMainNavButtons = (): NavBtn[] => [
    { icon: <ArrowLeft className="size-4.5" />, label: 'Dashboard', href: dashboardHref, shortcut: ['0'] },
    { icon: <User className="size-4.5" />, label: t('myProfile'), href: profileBase, active: segment === '', shortcut: ['1'] },
    { icon: <CreditCard className="size-4.5" />, label: t('billing'), href: `${profileBase}/billing`, active: segment === 'billing', shortcut: ['2'] },
    { icon: <Shield className="size-4.5" />, label: t('security'), href: `${profileBase}/security`, active: segment === 'security', shortcut: ['3'] },
    { icon: <Bell className="size-4.5" />, label: t('notifications'), href: `${profileBase}/notifications`, active: segment === 'notifications', shortcut: ['4'] },
    { icon: <ShieldAlert className="size-4.5" />, label: t('dangerZone'), href: `${profileBase}/danger`, active: segment === 'danger', shortcut: ['5'] },
  ]

  const getSubNavButtons = (): NavBtn[] => {
    switch (segment) {
      case 'billing':
        return [
          { icon: <Package className="size-4.5" />, label: t('myPlan'), href: `${profileBase}/billing/my-plan`, active: subSegment === 'my-plan', shortcut: ['S'] },
          { icon: <CreditCard className="size-4.5" />, label: t('paymentHistory'), href: `${profileBase}/billing`, active: subSegment === '', shortcut: ['F'] },
        ]
      case 'security':
        return [
          { icon: <KeyRound className="size-4.5" />, label: t('password'), href: `${profileBase}/security/password`, active: subSegment === 'password', shortcut: ['K'] },
          { icon: <Mail className="size-4.5" />, label: t('email'), href: `${profileBase}/security/email`, active: subSegment === 'email', shortcut: ['O'] },
          { icon: <Smartphone className="size-4.5" />, label: '2FA', disabled: true },
          { icon: <Activity className="size-4.5" />, label: t('sessions'), disabled: true },
        ]
      case 'notifications':
        return [
          { icon: <Bell className="size-4.5" />, label: t('general'), href: `${profileBase}/notifications`, active: true },
          { icon: <Mail className="size-4.5" />, label: 'Email', disabled: true },
        ]
      case 'danger':
        return []
      default:
        return []
    }
  }

  const getSubNavTitle = (): string => {
    switch (segment) {
      case 'billing': return t('billing')
      case 'security': return t('security')
      case 'notifications': return t('notifications')
      case 'danger': return t('dangerZone')
      default: return ''
    }
  }

  const activeTabFromRoute = segment === '' || ['billing', 'security', 'notifications', 'danger'].includes(segment) ? 0
    : ['docs', 'support', 'feedback'].includes(segment) ? 2 : 1
  const [activeTab, setActiveTab] = React.useState(activeTabFromRoute)
  React.useEffect(() => { setActiveTab(activeTabFromRoute) }, [activeTabFromRoute])

  // M — navigation tab, C — preferences tab, R — help/resources tab
  useHotkeys('m', () => { setActiveTab(0) }, { enableOnFormTags: false })
  useHotkeys('c', () => { setActiveTab(1) }, { enableOnFormTags: false })
  useHotkeys('r', () => { setActiveTab(2) }, { enableOnFormTags: false })

  // 0–5 — navigate to main nav sections
  useHotkeys('0', () => { router.push(dashboardHref) }, { enableOnFormTags: false })
  useHotkeys('1', () => { router.push(profileBase) }, { enableOnFormTags: false })
  useHotkeys('2', () => { router.push(`${profileBase}/billing`) }, { enableOnFormTags: false })
  useHotkeys('3', () => { router.push(`${profileBase}/security/password`) }, { enableOnFormTags: false })
  useHotkeys('4', () => { router.push(`${profileBase}/notifications`) }, { enableOnFormTags: false })
  useHotkeys('5', () => { router.push(`${profileBase}/danger`) }, { enableOnFormTags: false })

  const subNav = getSubNavButtons()

  const navContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection title={t('navigation')} buttons={getMainNavButtons()} />
      <AnimatePresence mode="wait">
        {subNav.length > 0 && (
          <motion.div
            key={`subnav-${segment}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <SidebarSection title={getSubNavTitle()} buttons={subNav} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )

  const preferencesContent = (
    <div className="p-3 flex flex-col gap-4">
      <SidebarSection
        title={t('preferences')}
        buttons={[
          { icon: <Palette className="size-4.5" />, label: t('appearance'), disabled: true },
          { icon: <Globe className="size-4.5" />, label: t('language'), disabled: true },
          { icon: <Clock className="size-4.5" />, label: t('timezone'), disabled: true },
          { icon: <LayoutDashboard className="size-4.5" />, label: t('theme'), disabled: true },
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
          { icon: <MessageCircle className="size-4.5" />, label: t('support'), href: `${profileBase}/support`, shortcut: ['1'] },
          { icon: <Star className="size-4.5" />, label: t('feedback'), disabled: true },
        ]}
      />
    </div>
  )

  const tabs = [
    { icon: <LayoutGrid className="h-5 w-5" />, content: navContent, shortcutKey: 'M', tooltip: 'Navegación (M)' },
    { icon: <Settings2 className="h-5 w-5" />, content: preferencesContent, shortcutKey: 'C', tooltip: 'Configuración (C)' },
    { icon: <CircleHelp className="h-5 w-5" />, content: helpContent, shortcutKey: 'R', tooltip: 'Recursos (R)' },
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
