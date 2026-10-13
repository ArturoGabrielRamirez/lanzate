"use client"

import { PageHeader } from "@/features/global/components/page-header/page-header"
import { useProfilePageHeaderData } from "@/features/profile/hooks/use-profile-page-header-data"

export function ProfilePageHeader() {
  const { title, breadcrumbs } = useProfilePageHeaderData()

  return <PageHeader title={title} breadcrumbs={breadcrumbs} titleSize="xs" titleClassName="text-muted-foreground" />
}
