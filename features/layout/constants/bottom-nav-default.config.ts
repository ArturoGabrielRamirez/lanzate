import {
  Home01Icon,
  SaleTag01Icon,
  Store01Icon,
  UserEdit01Icon,
} from "@hugeicons/core-free-icons";

import { AUTH_DASHBOARD_ROUTE, AUTH_PROFILE_ROUTE } from '@/features/auth/constants';
import { DASHBOARD_STORES_ROUTE } from '@/features/dashboard/constants';
import type { BottomNavConfig } from "@/features/global/types/bottom-nav.types";
import { LAYOUT_NEW_SALE_ROUTE } from '@/features/layout/constants/routes';
import type { DefaultBottomNavLabels } from '@/features/layout/types';

export function buildDefaultBottomNavConfig(labels: DefaultBottomNavLabels): BottomNavConfig {
  return {
    primaryItems: [
      {
        id: "dashboard",
        icon: Home01Icon,
        label: labels.home,
        href: AUTH_DASHBOARD_ROUTE,
      },
      {
        id: "new-sale",
        icon: SaleTag01Icon,
        label: labels.newSale,
        href: LAYOUT_NEW_SALE_ROUTE,
      },
      {
        id: "stores",
        icon: Store01Icon,
        label: labels.stores,
        href: DASHBOARD_STORES_ROUTE,
      },
      {
        id: "profile",
        icon: UserEdit01Icon,
        label: labels.profile,
        href: AUTH_PROFILE_ROUTE,
      },
    ],
  };
}
