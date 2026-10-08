import type { ProfileSegmentConfig } from "@/features/profile/types/components";

export type { ProfileSegmentConfig };

export function getProfileSegmentConfig(t: (key: string) => string): Record<string, ProfileSegmentConfig> {
  return {
    "":       { title: t('profile'),  label: t('profile')  },
    billing:  { title: t('billing'),  label: t('billing')  },
    password: { title: t('password'), label: t('password') },
    email:    { title: t('email'),    label: t('email')    },
    settings: { title: t('settings'), label: t('settings') },
    "my-orders": { title: t('myOrders'), label: t('myOrders') },
    danger: { title: t('dangerZone'), label: t('dangerZone') },
    account: { title: t('myAccount'), label: t('myAccount') },
  }
}
