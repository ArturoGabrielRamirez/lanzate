import Link from "next/link"
import * as React from "react"

import type { BreadcrumbEntry } from "@/features/global/types/breadcrumb.types"
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/features/shadcn/components/ui/breadcrumb"

export interface BreadcrumbsProps {
  items: BreadcrumbEntry[]
  className?: string
}

function renderCrumb(crumb: { label: string; href?: string }) {
  if (!crumb.href) return <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
  return (
    <BreadcrumbLink asChild>
      <Link href={crumb.href}>{crumb.label}</Link>
    </BreadcrumbLink>
  )
}

/**
 * Breadcrumbs Component
 *
 * Reusable breadcrumb navigation with smart collapsibility:
 * - ≤2 items: Shows all items
 * - >2 items: Shows first + ellipsis (mobile) / all middle items (desktop) + last
 *
 * Features:
 * - Responsive collapsing for mobile
 * - Optional links per item (href)
 * - Accessible ARIA attributes
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const isCollapsible = items.length > 2

  return (
    <Breadcrumb className={className}>
      <BreadcrumbList className="flex-nowrap truncate">
        {!isCollapsible ? (
          items.map((crumb, index) => (
            <React.Fragment key={index}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>{renderCrumb(crumb)}</BreadcrumbItem>
            </React.Fragment>
          ))
        ) : (
          <>
            {/* First item — always visible */}
            <BreadcrumbItem className="shrink-0">{renderCrumb(items[0])}</BreadcrumbItem>

            {/* Middle items — desktop only */}
            {items.slice(1, -1).map((crumb, i) => (
              <React.Fragment key={i + 1}>
                <BreadcrumbSeparator className="hidden sm:block" />
                <BreadcrumbItem className="hidden sm:inline-flex shrink-0">
                  {renderCrumb(crumb)}
                </BreadcrumbItem>
              </React.Fragment>
            ))}

            {/* Ellipsis — mobile only */}
            <BreadcrumbSeparator className="sm:hidden" />
            <BreadcrumbItem className="sm:hidden">
              <BreadcrumbEllipsis className="size-3.5 [&>svg]:size-3.5" />
            </BreadcrumbItem>

            {/* Last item — always visible */}
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0 truncate block">{renderCrumb(items.at(-1)!)}</BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
