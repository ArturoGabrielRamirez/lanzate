"use client"

import { useCallback, useMemo, useState } from "react"
import { useHotkeys } from "react-hotkeys-hook"

import { Container } from "@/features/global/components/container/container"
import {
  SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_COOKIE_MAX_AGE,
  SECTION_SIDEBAR_COOKIE_NAME,
  SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_GRID_CLASSNAME,
  SECTION_SIDEBAR_HOTKEY,
} from "@/features/global/constants/section-layout.constants"
import { SectionSidebarContext } from "@/features/global/contexts/section-sidebar-context"
import { modalDepth } from "@/features/global/stores/modal-depth"
import type { SectionSidebarLayoutProps } from "@/features/global/types/section-sidebar.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Two-column section layout (store admin, profile): side nav + page content,
 * with a sidebar column that can collapse to an icon rail.
 *
 * The collapse is a CSS transition of `grid-template-columns` driven by the
 * `--section-sidebar-w` length (see section-layout.constants.ts): no JS
 * animation loop, and `motion-reduce` turns it into an instant switch.
 * Toggled from the sidebar's own button or with Ctrl/⌘+B; the choice is
 * persisted in a cookie so the server renders the same width next time.
 */
export function SectionSidebarLayout({ initialCollapsed, header, children }: SectionSidebarLayoutProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed)

  const toggleCollapsed = useCallback(() => {
    const next = !collapsed
    setCollapsed(next)
    document.cookie = `${SECTION_SIDEBAR_COOKIE_NAME}=${next}; path=/; max-age=${SECTION_SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`
  }, [collapsed])

  useHotkeys(SECTION_SIDEBAR_HOTKEY, (e) => {
    if (modalDepth.get() > 0) return
    e.preventDefault()
    toggleCollapsed()
  }, { enableOnFormTags: false })

  const sidebarWidthClassName = collapsed ? SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME : SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME

  const contextValue = useMemo(
    () => ({ collapsed, toggleCollapsed, sidebarWidthClassName }),
    [collapsed, toggleCollapsed, sidebarWidthClassName],
  )

  return (
    <SectionSidebarContext.Provider value={contextValue}>
      {header}
      {/* lg:-mt-px: the sheets' top border slides under SectionTopNav's bottom rule,
          so both read as one line. The header covers that row, so the nav redraws
          the top arm of the sheets' corner marks itself. */}
      <Container
        as="section"
        className="grow flex px-0 lg:-mt-px"
        innerClassName={cn(SECTION_SIDEBAR_GRID_CLASSNAME, sidebarWidthClassName)}
      >
        {children}
      </Container>
    </SectionSidebarContext.Provider>
  )
}
