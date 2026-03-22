import type * as React from "react"

export interface BreadcrumbEntry {
  label: string
  href?: string
}

export interface PageHeaderProps {
  title: React.ReactNode
  breadcrumbs: BreadcrumbEntry[]
  actions?: React.ReactNode
}
