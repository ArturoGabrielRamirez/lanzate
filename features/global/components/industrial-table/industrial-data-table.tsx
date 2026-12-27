import { IndustrialTableShell } from "@/features/global/components/industrial-table/industrial-table-shell"
import { Text } from "@/features/global/components/typography/text/text"
import type { IndustrialDataTableProps } from "@/features/global/types/industrial-table.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Minimal table for any array of records, in the industrial detail style (the cash shift): muted
 * column headers, flat rows with a divider, figures to the right, optional totals row. Same column
 * shape as DataTable (`id`, `header`, `accessor`, `cell`) but with no sorting or sub-rows; for
 * those use DataTable. For lists with their own grid and card rows use IndustrialTableHeader/Row.
 */
export function IndustrialDataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyMessage,
  framed = false,
  className,
}: IndustrialDataTableProps<T>) {
  if (rows.length === 0 && emptyMessage) {
    return <Text size="xs">{emptyMessage}</Text>
  }

  const alignOf = (column: (typeof columns)[number], index: number) => column.align ?? (index === 0 ? "left" : "right")
  const alignClassName = (align: "left" | "right") => (align === "right" ? "text-right tabular-nums" : "text-left")
  const hasFooter = columns.some((column) => column.footer !== undefined)

  const table = (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            {columns.map((column, index) => (
              <th key={column.id} className={cn("py-1.5 pr-3 font-medium last:pr-0", alignClassName(alignOf(column, index)), column.className)}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)} className={cn("border-b border-border/40", hasFooter && "last:border-0")}>
              {columns.map((column, index) => {
                const value = column.accessor(row)
                return (
                  <td key={column.id} className={cn("py-1.5 pr-3 last:pr-0", alignClassName(alignOf(column, index)), column.className)}>
                    {column.cell ? column.cell(value, row) : value}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
        {hasFooter && (
          <tfoot>
            <tr className="border-t border-border font-semibold">
              {columns.map((column, index) => (
                <td key={column.id} className={cn("py-1.5 pr-3 last:pr-0", alignClassName(alignOf(column, index)))}>
                  {column.footer}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )

  return framed ? <IndustrialTableShell>{table}</IndustrialTableShell> : table
}
