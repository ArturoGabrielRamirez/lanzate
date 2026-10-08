"use client"

import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import { PageHeader } from "@/features/global/components/page-header/page-header"
import type { BreadcrumbEntry } from "@/features/global/types/page-header.types"
import { getOperationsSubsectionConfig, getSettingsSubsectionConfig, getStoreSegmentConfig } from "@/features/stores/constants/store-page-header.constants"
import type { StorePageHeaderProps } from "@/features/stores/types/components"

export function StorePageHeader({ subdomain }: StorePageHeaderProps) {
  const t = useTranslations('store.storePageHeader')
  const tLayout = useTranslations('layout.bottomNav')
  const pathname = usePathname()

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`
  const storesListHref = pathname.split(`/stores/${subdomain}`)[0] + "/stores"
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? ""
  const segments = afterBase.replace(/^\//, "").split("/")

  const segment = segments[0] ?? ""
  const PRODUCT_SUB_PAGES = ["categories", "expiry"]
  const OPERATIONS_SUB_PAGES = ["branches", "employees", "suppliers", "purchase-orders"]
  const isProductSubPage = segment === "products" && PRODUCT_SUB_PAGES.includes(segments[1] ?? "")
  const isProductDetail = segment === "products" && !!segments[1] && !isProductSubPage
  const isVariantDetail = isProductDetail && segments[2] === "variants" && !!segments[3]
  const isOrderDetail = segment === "orders" && !!segments[1]
  const isOperationsSubPage = segment === "operations" && OPERATIONS_SUB_PAGES.includes(segments[1] ?? "")
  const isBranchDetail = segment === "operations" && segments[1] === "branches" && !!segments[2]
  const isSettings = segment === "settings"

  // Hide header on detail pages that render their own PageHeader
  if (isProductDetail || isVariantDetail || isOrderDetail || isBranchDetail) {
    return null
  }

  const segmentConfig = getStoreSegmentConfig(t)
  const config = segmentConfig[segment] ?? {
    title: segment.charAt(0).toUpperCase() + segment.slice(1),
    label: segment,
  }

  let title: string
  let breadcrumbs: BreadcrumbEntry[]

  if (isVariantDetail) {
    title = t("variantDetail")
    breadcrumbs = [
      { label: tLayout('stores'), href: storesListHref },
      { label: subdomain, href: storeBase },
      { label: config.label, href: `${storeBase}/products` },
      { label: t("productDetail"), href: `${storeBase}/products/${segments[1]}` },
      { label: t("variantDetail") },
    ]
  } else if (isProductDetail) {
    title = t("productDetail")
    breadcrumbs = [
      { label: tLayout('stores'), href: storesListHref },
      { label: subdomain, href: storeBase },
      { label: config.label, href: `${storeBase}/products` },
      { label: t("productDetail") },
    ]
  } else if (isProductSubPage) {
    const subsegment = segments[1] ?? ""
    const subPageLabel =
      subsegment === "categories" ? t("categories") : subsegment === "expiry" ? t("expiry") : subsegment
    title = subPageLabel
    breadcrumbs = [
      { label: tLayout('stores'), href: storesListHref },
      { label: subdomain, href: storeBase },
      { label: config.label, href: `${storeBase}/products` },
      { label: subPageLabel },
    ]
  } else if (isOperationsSubPage) {
    const subsegment = segments[1] ?? ""
    const operationsConfig = getOperationsSubsectionConfig(t)
    const subsection = operationsConfig[subsegment] ?? {
      title: subsegment,
      label: subsegment,
    }
    title = subsection.title
    breadcrumbs = [
      { label: tLayout('stores'), href: storesListHref },
      { label: subdomain, href: storeBase },
      { label: config.label, href: `${storeBase}/operations` },
      { label: subsection.label },
    ]
  } else if (isSettings) {
    const subsegment = segments[1] ?? ""
    const subsectionConfig = getSettingsSubsectionConfig(t)
    const subsection = subsectionConfig[subsegment] ?? {
      title: t("settings"),
      label: t("settings"),
    }
    title = subsection.title
    breadcrumbs = [
      { label: tLayout("stores"), href: storesListHref },
      { label: subdomain, href: storeBase },
      { label: subsection.label },
    ]
  } else if (segment === "") {
    title = config.title
    breadcrumbs = [{ label: tLayout('stores'), href: storesListHref }, { label: subdomain }]
  } else {
    title = config.title
    breadcrumbs = [
      { label: tLayout('stores'), href: storesListHref },
      { label: subdomain, href: storeBase },
      { label: config.label },
    ]
  }

  return <PageHeader title={title} breadcrumbs={breadcrumbs} titleSize="xs" titleClassName="text-muted-foreground"/>
}
