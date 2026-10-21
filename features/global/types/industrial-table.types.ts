import type { BaseCardProps } from "@/features/global/types/base-card.types"

import type { ReactNode } from "react"


export interface IndustrialTableColumn {
  key: string
  /** Omit for a blank column (e.g. an actions column without title). */
  label?: ReactNode
  /** Defaults to `left` for the first column and `center` for the rest. */
  align?: "left" | "center"
  /** Extra classes, e.g. `hidden xl:block` for columns only shown on wide screens. */
  className?: string
}

export interface IndustrialTableHeaderProps {
  columns: IndustrialTableColumn[]
  /** Grid template shared with the rows, e.g. `md:grid-cols-[2fr_1fr_100px]`. */
  gridClassName: string
  className?: string
}

export interface IndustrialTableRowProps extends Omit<BaseCardProps, "layout" | "divided" | "padding" | "columnGap"> {
  /** Grid template shared with the header, e.g. `md:grid-cols-[2fr_1fr_100px]`. */
  gridClassName: string
}
