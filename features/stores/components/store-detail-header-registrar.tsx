"use client";

import { useEffect } from "react";

import { Breadcrumbs } from "@/features/global/components/breadcrumbs";
import { useStorePageHeaderOverride } from "@/features/stores/hooks/use-store-page-header-override";
import type { StoreDetailHeaderRegistrarProps } from "@/features/stores/types/store-page-header-override.types";

/**
 * StoreDetailHeaderRegistrar
 *
 * Pushes a detail page's already-resolved icon/title/breadcrumbs up into
 * StorePageBlueprintFrame's header override, so the blueprint's tag/rev bar
 * shows the real product/variant/order/branch name instead of falling back
 * to the subdomain. Renders nothing itself — StoreDetailPageHeader still
 * renders the mobile-only inline header (the blueprint bar is desktop-only).
 */
export function StoreDetailHeaderRegistrar({
  icon,
  title,
  breadcrumbs,
}: StoreDetailHeaderRegistrarProps) {
  const { setOverride } = useStorePageHeaderOverride();

  useEffect(() => {
    setOverride({
      tag: (
        <>
          {icon}
          <span className="truncate">{title}</span>
        </>
      ),
      rev: <Breadcrumbs items={breadcrumbs} />,
    });
    return () => setOverride(null);
  }, [icon, title, breadcrumbs, setOverride]);

  return null;
}
