"use client"

import { useCallback, useMemo, useState } from "react"
import { useHotkeys } from "react-hotkeys-hook"

import { Container } from "@/features/global/components/container/container"
import {
  SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_GRID_CLASSNAME,
} from "@/features/global/constants/section-layout.constants"
import { modalDepth } from "@/features/global/stores/modal-depth"
import { cn } from "@/features/shadcn/utils/cn"
import {
  STORE_SIDEBAR_COOKIE_MAX_AGE,
  STORE_SIDEBAR_COOKIE_NAME,
  STORE_SIDEBAR_HOTKEY,
} from "@/features/stores/constants/store-sidebar.constants"
import { StoreSidebarContext } from "@/features/stores/contexts/store-sidebar-context"
import type { StoreSidebarLayoutProps } from "@/features/stores/types/store-sidebar.types"

/**
 * Two-column store layout (StoreSideNav + page content) whose sidebar column
 * can collapse to an icon rail.
 *
 * The collapse is a CSS transition of `grid-template-columns` driven by the
 * `--section-sidebar-w` length (see section-layout.constants.ts): no JS animation
 * loop, and `motion-reduce` turns it into an instant switch.
 * Toggled from the sidebar's own button or with Ctrl/⌘+B; the choice is
 * persisted in a cookie so the server renders the same width next time.
 */
export function StoreSidebarLayout({ initialCollapsed, header, children }: StoreSidebarLayoutProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed)

  const toggleCollapsed = useCallback(() => {
    const next = !collapsed
    setCollapsed(next)
    document.cookie = `${STORE_SIDEBAR_COOKIE_NAME}=${next}; path=/; max-age=${STORE_SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`
  }, [collapsed])

  useHotkeys(STORE_SIDEBAR_HOTKEY, (e) => {
    if (modalDepth.get() > 0) return
    e.preventDefault()
    toggleCollapsed()
  }, { enableOnFormTags: false })

  const contextValue = useMemo(() => ({ collapsed, toggleCollapsed }), [collapsed, toggleCollapsed])

  return (
    <StoreSidebarContext.Provider value={contextValue}>
      {header}
      {/* lg:-mt-px: the sheets' top border slides under StoreTopNav's bottom rule,
          so both read as one line. The header covers that row, so the nav (SectionTopNav) redraws
          the top arm of the sheets' corner marks itself. */}
      <Container
        as="section"
        className="grow flex px-0 lg:-mt-px"
        innerClassName={cn(
          SECTION_SIDEBAR_GRID_CLASSNAME,
          collapsed ? SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME : SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
        )}
      >
        {children}
      </Container>
    </StoreSidebarContext.Provider>
  )
}
