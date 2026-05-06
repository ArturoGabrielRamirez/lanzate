import type { TitleSize } from "@/features/global/types/title.types"

import type * as React from "react"


export interface BreadcrumbEntry {
  label: string
  href?: string
}

export interface PageHeaderProps {
  title: React.ReactNode
  titleSize?: TitleSize
  subtitle?: string
  icon?: React.ReactNode
  breadcrumbs: BreadcrumbEntry[]
  actions?: React.ReactNode
  className?: string
  titleClassName?: string
}
