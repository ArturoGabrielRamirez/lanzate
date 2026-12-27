import { ListFooter } from "@/features/global/components/list-footer/list-footer";
import { ListSkeleton } from "@/features/global/components/list-skeleton/list-skeleton";
import { BranchListColumnHeader } from "@/features/stores/components/branch-list-column-header";
import { BRANCH_DEFAULT_PAGE_SIZE, BRANCH_LIST_SKELETON_ROWS, BRANCH_ROW_GRID_CLASSNAME } from "@/features/stores/constants";

export function BranchListSkeleton() {
    return (
        <ListSkeleton
            header={<BranchListColumnHeader />}
            rows={BRANCH_LIST_SKELETON_ROWS}
            gridClassName={BRANCH_ROW_GRID_CLASSNAME}
            columns={5}
            actionButtons={6}
            pagination={
                <ListFooter
                    currentPage={1}
                    pageSize={BRANCH_DEFAULT_PAGE_SIZE}
                    totalItems={0}
                    isLoading={true}
                />
            }
        />
    );
}
