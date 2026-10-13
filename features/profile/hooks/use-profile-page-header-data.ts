"use client"

import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import type { BreadcrumbEntry } from "@/features/global/types/page-header.types"
import { PROFILE_LEADING_SLASH_REGEX } from "@/features/profile/constants"
import { getProfileSegmentConfig } from "@/features/profile/constants/profile-page-header.constants"

const SUB_SEGMENT_LABELS: Record<string, Record<string, string>> = {
  settings: {
    notifications: 'notifications',
  },
}

export interface ProfilePageHeaderData {
  title: string
  breadcrumbs: BreadcrumbEntry[]
}

/**
 * Computes the current profile sub-route's title + breadcrumb trail from the
 * pathname. Shared by ProfilePageHeader and the BlueprintFrame tag/rev wired
 * up in the profile layout, so both stay in sync with a single source of
 * truth — mirrors useStorePageHeaderData.
 */
export function useProfilePageHeaderData(): ProfilePageHeaderData {
  const t = useTranslations('profile.pageHeader')
  const pathname = usePathname()

  const profileBase = pathname.split("/profile")[0] + "/profile"
  const afterBase = pathname.split("/profile")[1] ?? ""
  const parts = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, "").split("/")
  const segment = parts[0] ?? ""
  const subSegment = parts[1] ?? ""

  const segmentConfig = getProfileSegmentConfig(t)
  const config = segmentConfig[segment] ?? {
    title: segment.charAt(0).toUpperCase() + segment.slice(1),
    label: segment,
  }

  const subLabel = SUB_SEGMENT_LABELS[segment]?.[subSegment]
    ? t(SUB_SEGMENT_LABELS[segment][subSegment])
    : undefined

  const title = config.title

  let breadcrumbs: BreadcrumbEntry[]
  if (segment === "") {
    breadcrumbs = [{ label: config.label }]
  } else if (subLabel) {
    breadcrumbs = [
      { label: segmentConfig[""].label, href: profileBase },
      { label: config.label, href: `${profileBase}/${segment}` },
      { label: subLabel },
    ]
  } else {
    breadcrumbs = [
      { label: segmentConfig[""].label, href: profileBase },
      { label: config.label },
    ]
  }

  return { title, breadcrumbs }
}
