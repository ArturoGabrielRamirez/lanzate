import { ListPagination } from "@/features/global/components/pagination/list-pagination"
import type { ListPaginationProps } from "@/features/global/types/pagination"

/**
 * ListFooter — the paginator at the bottom of a list page. Renders nothing when there are no
 * items (and the data is not loading); while loading it shows the paginator's dash structure.
 */
export function ListFooter(props: ListPaginationProps) {
    if (props.totalItems === 0 && !props.isLoading) return null

    return (
        <div className="mt-auto">
            <ListPagination {...props} />
        </div>
    )
}
