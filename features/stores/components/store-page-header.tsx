"use client"

import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { PageHeader } from "@/features/global/components/page-header/page-header"
import type { BreadcrumbEntry } from "@/features/global/types/page-header.types"
import { getStoreSegmentConfig } from "@/features/stores/constants/store-page-header.constants"

interface StorePageHeaderProps {
  subdomain: string
}

export function StorePageHeader({ subdomain }: StorePageHeaderProps) {
  const t = useTranslations('store.storePageHeader')
  const tLayout = useTranslations('layout.bottomNav')
  const pathname = usePathname()

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`
  const storesListHref = pathname.split(`/stores/${subdomain}`)[0] + "/stores"
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? ""
  const segment = afterBase.replace(/^\//, "").split("/")[0] ?? ""

  const segmentConfig = getStoreSegmentConfig(t)
  const config = segmentConfig[segment] ?? {
    title: segment.charAt(0).toUpperCase() + segment.slice(1),
    label: segment,
  }

  const breadcrumbs: BreadcrumbEntry[] =
    segment === ""
      ? [{ label: tLayout('stores'), href: storesListHref }, { label: subdomain }]
      : [
          { label: tLayout('stores'), href: storesListHref },
          { label: subdomain, href: storeBase },
          { label: config.label },
        ]

  return <PageHeader title={config.title} breadcrumbs={breadcrumbs} />
}
