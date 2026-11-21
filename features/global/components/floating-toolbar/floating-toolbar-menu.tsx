"use client"

import { Menu } from "@ui-sdk/react/menu"

import type { FloatingToolbarMenuProps } from "@/features/global/components/floating-toolbar/floating-toolbar.types"

export function FloatingToolbarMenu(props: FloatingToolbarMenuProps) {
  return <Menu {...props} />
}
