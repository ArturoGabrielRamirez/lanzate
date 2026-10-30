import { ListSkeleton } from "@/features/global/components/list-skeleton/list-skeleton";
import { ListPagination } from "@/features/global/components/pagination/list-pagination";
import { BranchListColumnHeader } from "@/features/stores/components/branch-list-column-header";
import { BRANCH_DEFAULT_PAGE_SIZE, BRANCH_LIST_SKELETON_ROWS } from "@/features/stores/constants";

export function BranchListSkeleton() {
    return (
        <ListSkeleton
            header={<BranchListColumnHeader />}
            rows={BRANCH_LIST_SKELETON_ROWS}
            pagination={
                <ListPagination
                    currentPage={1}
                    pageSize={BRANCH_DEFAULT_PAGE_SIZE}
                    totalItems={0}
                    isLoading={true}
                />
            }
        />
    );
}
