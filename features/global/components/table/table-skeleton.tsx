import { DataTableLoading } from "@/features/global/components/table/data-table-loading"
import { TABLE_SKELETON_DEFAULT_ROWS } from "@/features/global/constants/skeleton.constants"
import type { TableSkeletonProps } from "@/features/global/types/table-skeleton.types"
import { Skeleton } from "@/features/shadcn/components/ui/skeleton"
import { Table, TableHead, TableHeader, TableRow } from "@/features/shadcn/components/ui/table"

/**
 * Loading state for screens that render a DataTable: the same table frame, a header row and
 * placeholder rows, with as many columns as the real table.
 */
function TableSkeleton({ columns, rows = TABLE_SKELETON_DEFAULT_ROWS }: TableSkeletonProps) {
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    {Array.from({ length: columns }).map((_, index) => (
                        <TableHead key={index}>
                            <Skeleton className="h-3 w-16" />
                        </TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <DataTableLoading columns={columns} rows={rows} showHeader={false} />
        </Table>
    )
}

export { TableSkeleton }
