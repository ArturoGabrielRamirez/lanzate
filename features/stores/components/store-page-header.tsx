"use client"

import { PageHeader } from "@/features/global/components/page-header/page-header"
import { useStorePageHeaderData } from "@/features/stores/hooks/use-store-page-header-data"
import type { StorePageHeaderProps } from "@/features/stores/types/components"

export function StorePageHeader({ subdomain }: StorePageHeaderProps) {
  const data = useStorePageHeaderData(subdomain)

  if (!data) return null

  return <PageHeader title={data.title} breadcrumbs={data.breadcrumbs} titleSize="xs" titleClassName="text-muted-foreground"/>
}
