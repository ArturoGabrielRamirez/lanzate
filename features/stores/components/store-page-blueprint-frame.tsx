"use client"

import { useState } from "react"

import { Breadcrumbs } from "@/features/global/components/breadcrumbs"
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame"
import { StorePageHeader } from "@/features/stores/components/store-page-header"
import { StorePageHeaderOverrideContext } from "@/features/stores/contexts/store-page-header-override-context"
import { useStorePageHeaderData } from "@/features/stores/hooks/use-store-page-header-data"
import type { StorePageHeaderOverride } from "@/features/stores/types/store-page-header-override.types"

interface StorePageBlueprintFrameProps {
  subdomain: string
  children: React.ReactNode
}

/**
 * Wraps the store admin content column in the industrial BlueprintFrame,
 * reusing StorePageHeader's own title/breadcrumb data for the sheet's tag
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
    <div className="min-w-0">
      <BlueprintFrame
        tag={tag}
        rev={rev}
        wide
        fixedPadding
        fillHeight
      >
        <StorePageHeaderOverrideContext.Provider value={{ override, setOverride }}>
          <div className="min-w-0 flex flex-1 flex-col px-4 py-4 pb-20 md:pb-4">
            {/* Title/breadcrumbs now live in the BlueprintFrame tag/rev above —
                kept here (disabled) rather than deleted. */}
            {false && <StorePageHeader subdomain={subdomain} />}
            {children}
          </div>
        </StorePageHeaderOverrideContext.Provider>
      </BlueprintFrame>
    </div>
  )
}
