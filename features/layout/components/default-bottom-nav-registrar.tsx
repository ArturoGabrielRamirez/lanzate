"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { buildDefaultBottomNavConfig } from "@/features/layout/constants/bottom-nav-default.config";

export function DefaultBottomNavRegistrar() {
  const { setDefaultConfig } = useBottomNav();
  const t = useTranslations('layout.bottomNav');

  useEffect(() => {
    setDefaultConfig(
      buildDefaultBottomNavConfig({
        home: t('home'),
        newSale: t('newSale'),
        stores: t('stores'),
        profile: t('profile'),
      })
    );
    return () => setDefaultConfig(null);
  }, [setDefaultConfig, t]);

  return null;
}
