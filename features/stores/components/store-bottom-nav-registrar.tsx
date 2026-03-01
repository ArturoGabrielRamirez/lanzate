"use client";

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

  const storeBase =
    pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`;
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? "";
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? "";

  useEffect(() => {
    setOverrideConfig(
      buildStoreNavConfig(storeBase, segment, {
        storeId,
        goBack: () => router.back(),
      })
    );
    return () => setOverrideConfig(null);
  }, [storeBase, segment, storeId, setOverrideConfig, router]);

  return null;
}
