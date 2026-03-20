import Link from "next/link"
import * as React from "react"

import { Title } from "@/features/global/components/typography/title/title"
import type { PageHeaderProps } from "@/features/global/types/page-header.types"
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/features/shadcn/components/ui/breadcrumb"

function renderCrumb(crumb: { label: string; href?: string }) {
  if (!crumb.href) return <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
  return (
    <BreadcrumbLink asChild>
      <Link href={crumb.href}>{crumb.label}</Link>
    </BreadcrumbLink>
  )
}

export function PageHeader({ title, breadcrumbs, actions }: PageHeaderProps) {
  const isCollapsible = breadcrumbs.length > 2

  return (
    <header className="mb-4 flex flex-col lg:flex-row gap-0  lg:items-center justify-between lg:gap-4">
      <Title size="md" className="shrink-0 whitespace-nowrap">{title}</Title>
      <div className="flex shrink min-w-0 items-center gap-4 overflow-hidden">
        <Breadcrumb>
          <BreadcrumbList className="flex-nowrap">
            {!isCollapsible ? (
              breadcrumbs.map((crumb, index) => (
                <React.Fragment key={index}>
                  {index > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>{renderCrumb(crumb)}</BreadcrumbItem>
                </React.Fragment>
              ))
            ) : (
              <>
                {/* First item — always visible */}
                <BreadcrumbItem className="shrink-0">{renderCrumb(breadcrumbs[0])}</BreadcrumbItem>

                {/* Middle items — desktop only */}
                {breadcrumbs.slice(1, -1).map((crumb, i) => (
                  <React.Fragment key={i + 1}>
                    <BreadcrumbSeparator className="hidden sm:block" />
                    <BreadcrumbItem className="hidden sm:inline-flex">
                      {renderCrumb(crumb)}
                    </BreadcrumbItem>
                  </React.Fragment>
                ))}

                {/* Ellipsis — mobile only */}
                <BreadcrumbSeparator className="sm:hidden" />
                <BreadcrumbItem className="sm:hidden">
                  <BreadcrumbEllipsis />
                </BreadcrumbItem>

                {/* Last item — always visible */}
                <BreadcrumbSeparator />
                <BreadcrumbItem>{renderCrumb(breadcrumbs.at(-1)!)}</BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  )
}
