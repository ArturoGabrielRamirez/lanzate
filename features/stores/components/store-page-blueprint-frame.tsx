"use client"

import { useState } from "react"

import { Breadcrumbs } from "@/features/global/components/breadcrumbs"
import { SectionPageFrame } from "@/features/global/components/section-page-frame/section-page-frame"
import { StorePageHeaderOverrideContext } from "@/features/stores/contexts/store-page-header-override-context"
import { useStorePageHeaderData } from "@/features/stores/hooks/use-store-page-header-data"
import type { StorePageBlueprintFrameProps } from "@/features/stores/types/components"
import type { StorePageHeaderOverride } from "@/features/stores/types/store-page-header-override.types"

/**
 * Wraps the store admin content column in the shared SectionPageFrame,
 * using useStorePageHeaderData's title/breadcrumb data for the sheet's tag
 * and rev slots instead of rendering a separate PageHeader above children.
 *
 * Detail routes (product/variant/order/branch) can't be described from the
 * pathname alone — their title comes from a DB fetch deep inside children,
 * behind a Suspense boundary. Those pages register their resolved
 * icon/title/breadcrumbs via useStorePageHeaderOverride (see
 * StoreDetailHeaderRegistrar), which takes priority over the pathname-based
 * data below while mounted.
 */
export function StorePageBlueprintFrame({ subdomain, children }: StorePageBlueprintFrameProps) {
  const data = useStorePageHeaderData(subdomain)
  const [override, setOverride] = useState<StorePageHeaderOverride | null>(null)

  const tag = override?.tag ?? data?.title ?? subdomain
  const rev = override?.rev ?? (data ? <Breadcrumbs items={data.breadcrumbs} /> : null)

  return (
    <SectionPageFrame tag={tag} rev={rev}>
      <StorePageHeaderOverrideContext.Provider value={{ override, setOverride }}>
        {children}
      </StorePageHeaderOverrideContext.Provider>
    </SectionPageFrame>
  )
}
