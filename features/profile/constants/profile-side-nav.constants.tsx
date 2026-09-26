import {
  Activity,
  Bell,
  Clock,
  Globe,
  IdCard,
  Mail,
  KeyRound,
  Package,
  Palette,
  CreditCard,
  Smartphone,
  SunMoon,
  TriangleAlert,
  User,
} from 'lucide-react'

import type { NavBtn } from '@/features/global/types/sidebar-nav.types'

export interface ProfileSubNavLabels {
  myProfile: string
  myAccount: string
  myPlan: string
  paymentHistory: string
  password: string
  email: string
  sessions: string
  appearance: string
  theme: string
  timezone: string
  language: string
  notifications: string
  dangerZone: string
}

export function getProfileSubNavButtons(
  profileBase: string,
  segment: string,
  subsegment: string,
  labels: ProfileSubNavLabels,
): NavBtn[] {
  switch (segment) {
    case '':
    case 'account':
    case 'danger':
      return [
        {
          icon: <User className="size-4.5" />,
          label: labels.myProfile,
          href: profileBase,
          active: segment === '',
          shortcut: ['P'],
        },
        {
          icon: <IdCard className="size-4.5" />,
          label: labels.myAccount,
          href: `${profileBase}/account`,
          active: segment === 'account',
          shortcut: ['C'],
        },
        {
          icon: <TriangleAlert className="size-4.5" />,
          label: labels.dangerZone,
          href: `${profileBase}/danger`,
          active: segment === 'danger',
          shortcut: ['D'],
        },
      ]
    case 'billing':
      return [
        {
          icon: <Package className="size-4.5" />,
          label: labels.myPlan,
          href: `${profileBase}/billing/my-plan`,
          active: subsegment === 'my-plan',
          shortcut: ['S'],
        },
        {
          icon: <CreditCard className="size-4.5" />,
          label: labels.paymentHistory,
          href: `${profileBase}/billing`,
          active: subsegment === '',
          shortcut: ['F'],
        },
      ]
    case 'security':
      return [
        {
          icon: <KeyRound className="size-4.5" />,
          label: labels.password,
          href: `${profileBase}/security/password`,
          active: subsegment === 'password',
          shortcut: ['K'],
        },
        {
          icon: <Mail className="size-4.5" />,
          label: labels.email,
          href: `${profileBase}/security/email`,
          active: subsegment === 'email',
          shortcut: ['O'],
        },
        {
          icon: <Smartphone className="size-4.5" />,
          label: '2FA',
          disabled: true,
        },
        {
          icon: <Activity className="size-4.5" />,
          label: labels.sessions,
          disabled: true,
        },
      ]
    case 'settings':
      return [
        {
          icon: <Palette className="size-4.5" />,
          label: labels.appearance,
          disabled: true,
        },
        {
          icon: <SunMoon className="size-4.5" />,
          label: labels.theme,
          disabled: true,
        },
        {
          icon: <Clock className="size-4.5" />,
          label: labels.timezone,
          disabled: true,
        },
        {
          icon: <Globe className="size-4.5" />,
          label: labels.language,
          disabled: true,
        },
        {
          icon: <Bell className="size-4.5" />,
          label: labels.notifications,
          href: `${profileBase}/settings/notifications`,
          active: subsegment === 'notifications',
          shortcut: ['G'],
        },
      ]
    default:
      return []
  }
}
