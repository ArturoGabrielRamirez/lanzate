import type { IndustrialTableHeaderProps } from "@/features/global/types/industrial-table.types"
import { cn } from "@/features/shadcn/utils/cn"

const columnLabelClassName =
  "py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground"

/**
 * Desktop-only column header for an industrial table. Place it inside
 * IndustrialTableShell above the rows and pass the same `gridClassName` the
 * rows use so the columns line up.
 */
export function IndustrialTableHeader({ columns, gridClassName, className }: IndustrialTableHeaderProps) {
  return (
    <div className={cn("hidden md:grid items-center border-b border-border", gridClassName, className)}>
      {columns.map((column, index) => {
        const align = column.align ?? (index === 0 ? "left" : "center")

        return (
          <span
            key={column.key}
            className={cn(
              columnLabelClassName,
              align === "center" ? "text-center" : "text-left",
              index > 0 && "border-l border-border",
              column.className,
            )}
          >
            {column.label}
          </span>
        )
      })}
    </div>
  )
}
