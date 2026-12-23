"use client"

import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"

import type { BreadcrumbEntry } from "@/features/global/types/breadcrumb.types"
import type { SectionPageHeaderData } from "@/features/global/types/section-page-frame.types"
import { getOperationsSubsectionConfig, getSettingsSubsectionConfig, getStoreSegmentConfig } from "@/features/stores/constants/store-page-header.constants"

/**
 * Computes the current store sub-route's title + breadcrumb trail from the
 * pathname. Returns null on detail pages (product/variant/order/branch
 * detail, cash shift detail) that render their own title inline instead.
 *
 * Feeds the BlueprintFrame tag/rev wired up in the store subdomain layout.
 */
export function useStorePageHeaderData(subdomain: string): SectionPageHeaderData | null {
  const t = useTranslations('store.storePageHeader')
  const tLayout = useTranslations('layout.bottomNav')
  const pathname = usePathname()

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`
  const storesListHref = pathname.split(`/stores/${subdomain}`)[0] + "/stores"
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? ""
  const segments = afterBase.replace(/^\//, "").split("/")

  const segment = segments[0] ?? ""
  const PRODUCT_SUB_PAGES = ["categories", "expiry", "promotions"]
  const OPERATIONS_SUB_PAGES = ["branches", "employees", "cash-registers", "cash-shifts", "suppliers", "purchase-orders"]
  const isProductSubPage = segment === "products" && PRODUCT_SUB_PAGES.includes(segments[1] ?? "")
  const isProductDetail = segment === "products" && !!segments[1] && !isProductSubPage
  const isVariantDetail = isProductDetail && segments[2] === "variants" && !!segments[3]
  const isOrderDetail = segment === "orders" && !!segments[1]
  const isOperationsSubPage = segment === "operations" && OPERATIONS_SUB_PAGES.includes(segments[1] ?? "")
  const isBranchDetail = segment === "operations" && segments[1] === "branches" && !!segments[2]
  // A cash shift's detail (operations/cash-shifts/[shiftId]) has its own header
  const isCashShiftDetail = segment === "operations" && segments[1] === "cash-shifts" && !!segments[2]
  const isSettings = segment === "settings"

  // Detail pages render their own PageHeader — no data to hand up
  if (isProductDetail || isVariantDetail || isOrderDetail || isBranchDetail || isCashShiftDetail) {
    return null
  }

  const segmentConfig = getStoreSegmentConfig(t)
  const config = segmentConfig[segment] ?? {
    title: segment.charAt(0).toUpperCase() + segment.slice(1),
    label: segment,
  }

  let title: string
  let breadcrumbs: BreadcrumbEntry[]

  if (isProductSubPage && segments[1] === "expiry" && segments[2] === "reports") {
    title = t("expiryReports")
    breadcrumbs = [
      { label: tLayout("stores"), href: storesListHref },
      { label: subdomain, href: storeBase },
      { label: config.label, href: `${storeBase}/products` },
      { label: t("expiry"), href: `${storeBase}/products/expiry` },
      { label: title },
    ]
  } else if (isProductSubPage) {
    const subsegment = segments[1] ?? ""
    const subPageLabel =
      subsegment === "categories" ? t("categories")
        : subsegment === "expiry" ? t("expiry")
        : subsegment === "promotions" ? t("promotions")
        : subsegment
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

  return { title, breadcrumbs }
}
