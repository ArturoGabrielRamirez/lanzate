import type { BaseCardProps } from "@/features/global/types/base-card.types"
import type { ColumnDef } from "@/features/global/types/data-table"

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

/** Column of the data-driven IndustrialDataTable: the DataTable column shape, plus alignment and a footer cell. */
export type IndustrialDataColumn<T> = Pick<ColumnDef<T>, "id" | "header" | "accessor" | "cell" | "className"> & {
  /** Numbers read better to the right. Defaults to `left` for the first column and `right` for the rest. */
  align?: "left" | "right"
  /** Cell of the totals row. The row shows only if some column has one. */
  footer?: ReactNode
}

export interface IndustrialDataTableProps<T> {
  columns: IndustrialDataColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  /** Shown instead of the table when there are no rows. */
  emptyMessage?: ReactNode
  /** Wraps the table in the industrial frame (IndustrialTableShell). Leave off inside a card. */
  framed?: boolean
  className?: string
}
