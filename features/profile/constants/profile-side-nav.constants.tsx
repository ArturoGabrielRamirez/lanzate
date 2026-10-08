import {
  Bell,
  Clock,
  Globe,
  IdCard,
  Mail,
  KeyRound,
  Package,
  Palette,
  CreditCard,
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
    case 'password':
    case 'email':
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
          icon: <KeyRound className="size-4.5" />,
          label: labels.password,
          href: `${profileBase}/password`,
          active: segment === 'password',
          shortcut: ['K'],
        },
        {
          icon: <Mail className="size-4.5" />,
          label: labels.email,
          href: `${profileBase}/email`,
          active: segment === 'email',
          shortcut: ['O'],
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
