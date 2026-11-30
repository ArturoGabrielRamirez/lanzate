import { Badge } from "@/features/global/components/badge/badge"
import { IndustrialTableShell } from "@/features/global/components/industrial-table"
import { Title } from "@/features/global/components/typography/title/title"
import type { DetailListSectionProps } from "@/features/global/types/detail-list-section.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * A list under a detail page (variants, order items, batches, activity): the heading with its
 * count and action, and the same industrial table as the list screens (frame, column header, rows
 * split by lines). The rows and the header are the feature's; this only supplies the frame, so the
 * detail lists look like `/products` or `/branches`. Its loading twin is `DetailRowsSkeleton`.
 */
function DetailListSection({
  icon,
  title,
  count,
  action,
  header,
  isEmpty = false,
  emptyState,
  children,
  className,
}: DetailListSectionProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="text-muted-foreground [&>svg]:size-4">
          {icon}
        </span>
        <Title size="sm">{title}</Title>
        {count !== undefined && <Badge variant="outline" size="sm">{count}</Badge>}
        {action && <div className="ml-auto">{action}</div>}
      </div>

      {isEmpty ? (
        emptyState
      ) : (
        <IndustrialTableShell>
          {header}
          <div className="flex flex-col divide-y divide-border">{children}</div>
        </IndustrialTableShell>
      )}
    </div>
  )
}

export { DetailListSection }
