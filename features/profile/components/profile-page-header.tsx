"use client"

import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { PageHeader } from "@/features/global/components/page-header/page-header"
import type { BreadcrumbEntry } from "@/features/global/types/page-header.types"
import { PROFILE_LEADING_SLASH_REGEX } from "@/features/profile/constants"
import { getProfileSegmentConfig } from "@/features/profile/constants/profile-page-header.constants"

export function ProfilePageHeader() {
  const t = useTranslations('profile.pageHeader')
  const pathname = usePathname()

  const profileBase = pathname.split("/profile")[0] + "/profile"
  const afterBase = pathname.split("/profile")[1] ?? ""
  const segment = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, "").split("/")[0] ?? ""

  const segmentConfig = getProfileSegmentConfig(t)
  const config = segmentConfig[segment] ?? {
    title: segment.charAt(0).toUpperCase() + segment.slice(1),
    label: segment,
  }

  const breadcrumbs: BreadcrumbEntry[] =
    segment === ""
      ? [{ label: config.label }]
      : [{ label: segmentConfig[""].label, href: profileBase }, { label: config.label }]

  return <PageHeader title={config.title} breadcrumbs={breadcrumbs} />
}
