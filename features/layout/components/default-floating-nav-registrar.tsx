"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { buildDefaultFloatingNavConfig } from "@/features/layout/constants/floating-nav-default.config";
import { usePathname } from "@/i18n/navigation";

/** Sets the floating toolbar's default config (everything outside a store). */
export function DefaultFloatingNavRegistrar() {
  const { setDefaultToolbarConfig } = useBottomNav();
  const pathname = usePathname();
  const t = useTranslations("layout.bottomNav");
  const tProfile = useTranslations("profile.sidebar");

  useEffect(() => {
    setDefaultToolbarConfig(
      buildDefaultFloatingNavConfig(pathname, {
        home: t("home"),
        stores: t("stores"),
        newSale: t("newSale"),
        profile: t("profile"),
        myOrders: tProfile("myOrders"),
        settings: tProfile("settings"),
        profileSubNav: {
          myProfile: tProfile("myProfile"),
          myAccount: tProfile("myAccount"),
          myPlan: tProfile("myPlan"),
          paymentHistory: tProfile("paymentHistory"),
          password: tProfile("password"),
          email: tProfile("email"),
          appearance: tProfile("appearance"),
          theme: tProfile("theme"),
          timezone: tProfile("timezone"),
          language: tProfile("language"),
          notifications: tProfile("notifications"),
          dangerZone: tProfile("dangerZone"),
        },
      }),
    );
  }, [pathname, setDefaultToolbarConfig, t, tProfile]);

  // Cleared only on unmount, not on every path change, so the toolbar doesn't blink.
  useEffect(() => () => setDefaultToolbarConfig(null), [setDefaultToolbarConfig]);

  return null;
}
