"use client"

import { Breadcrumbs } from "@/features/global/components/breadcrumbs"
import { SectionPageFrame } from "@/features/global/components/section-page-frame/section-page-frame"
import { useProfilePageHeaderData } from "@/features/profile/hooks/use-profile-page-header-data"
import type { ProfilePageBlueprintFrameProps } from "@/features/profile/types/components"

/**
 * Wraps the profile content column in the shared SectionPageFrame,
 * using useProfilePageHeaderData's title/breadcrumb data for the sheet's tag
 * and rev slots instead of rendering a separate PageHeader above children —
 * mirrors StorePageBlueprintFrame.
 */
export function ProfilePageBlueprintFrame({ children }: ProfilePageBlueprintFrameProps) {
  const { title, breadcrumbs } = useProfilePageHeaderData()

  return (
    <SectionPageFrame tag={title} rev={<Breadcrumbs items={breadcrumbs} />}>
      {children}
    </SectionPageFrame>
  )
}
