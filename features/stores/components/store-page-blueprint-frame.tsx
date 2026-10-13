"use client"

import { Breadcrumbs } from "@/features/global/components/breadcrumbs"
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame"
import { StorePageHeader } from "@/features/stores/components/store-page-header"
import { useStorePageHeaderData } from "@/features/stores/hooks/use-store-page-header-data"

interface StorePageBlueprintFrameProps {
  subdomain: string
  children: React.ReactNode
}

/**
 * Wraps the store admin content column in the industrial BlueprintFrame,
 * reusing StorePageHeader's own title/breadcrumb data for the sheet's tag
 * and rev slots instead of rendering a separate PageHeader above children.
 */
export function StorePageBlueprintFrame({ subdomain, children }: StorePageBlueprintFrameProps) {
  const data = useStorePageHeaderData(subdomain)

  return (
    <div className="min-w-0">
      <BlueprintFrame
        tag={data?.title ?? subdomain}
        rev={data ? <Breadcrumbs items={data.breadcrumbs} /> : null}
        wide
        fixedPadding
        fillHeight
      >
        <div className="min-w-0 flex flex-1 flex-col px-4 py-1.5 pb-4">
          {/* Title/breadcrumbs now live in the BlueprintFrame tag/rev above —
              kept here (disabled) rather than deleted. */}
          {false && <StorePageHeader subdomain={subdomain} />}
          {children}
        </div>
      </BlueprintFrame>
    </div>
  )
}
