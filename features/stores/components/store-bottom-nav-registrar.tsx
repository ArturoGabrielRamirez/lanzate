"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { buildStoreNavConfig } from "@/features/stores/constants/bottom-nav-store.config";
import type { StoreBottomNavRegistrarProps } from "@/features/stores/types";
import { usePathname, useRouter } from "@/i18n/navigation";

export function StoreBottomNavRegistrar({
  subdomain,
  storeId,
}: StoreBottomNavRegistrarProps) {
  const { setOverrideConfig } = useBottomNav();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations('store.bottomNav');

  const storeBase =
    pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? "";

  useEffect(() => {
    setOverrideConfig(
      buildStoreNavConfig(storeBase, segment, {
        storeId,
        goBack: () => router.back(),
        labels: {
          back: t('back'),
          general: t('general'),
          products: t('products'),
          orders: t('orders'),
          operations: t('operations'),
          createProduct: t('createProduct'),
          categories: t('categories'),
          branches: t('branches'),
          employees: t('employees'),
          suppliers: t('suppliers'),
        },
      })
    );
    return () => setOverrideConfig(null);
  }, [storeBase, segment, storeId, setOverrideConfig, router, t]);

  return null;
}
