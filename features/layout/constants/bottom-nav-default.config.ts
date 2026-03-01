import {
  Home01Icon,
  SaleTag01Icon,
  Store01Icon,
  UserEdit01Icon,
} from "@hugeicons/core-free-icons";

import type { BottomNavConfig } from "@/features/global/types/bottom-nav.types";

export const defaultBottomNavConfig: BottomNavConfig = {
  primaryItems: [
    {
      id: "dashboard",
      icon: Home01Icon,
      label: "Inicio",
      href: "/dashboard",
    },
    {
      id: "new-sale",
      icon: SaleTag01Icon,
      label: "Venta",
      href: "/new-sale",
    },
    {
      id: "stores",
      icon: Store01Icon,
      label: "Tiendas",
      href: "/stores",
    },
    {
      id: "profile",
      icon: UserEdit01Icon,
      label: "Perfil",
      href: "/profile",
    },
  ],
};
