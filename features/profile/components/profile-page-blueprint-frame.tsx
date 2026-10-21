"use client"

import { Breadcrumbs } from "@/features/global/components/breadcrumbs"
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame"
import { useProfilePageHeaderData } from "@/features/profile/hooks/use-profile-page-header-data"

interface ProfilePageBlueprintFrameProps {
  children: React.ReactNode
}

/**
 * Wraps the profile content column in the industrial BlueprintFrame,
 * using useProfilePageHeaderData's title/breadcrumb data for the sheet's tag
 * and rev slots instead of rendering a separate PageHeader above children —
 * mirrors StorePageBlueprintFrame.
 */
export function ProfilePageBlueprintFrame({ children }: ProfilePageBlueprintFrameProps) {
  const { title, breadcrumbs } = useProfilePageHeaderData()

  return (
    <div className="min-w-0">
      <BlueprintFrame tag={title} rev={<Breadcrumbs items={breadcrumbs} />} wide fixedPadding fillHeight>
        <div className="min-w-0 flex flex-1 flex-col px-4 py-1.5 pb-4">
          {/* Title/breadcrumbs live in the BlueprintFrame tag/rev above. */}
          {children}
        </div>
      </BlueprintFrame>
    </div>
  )
}
