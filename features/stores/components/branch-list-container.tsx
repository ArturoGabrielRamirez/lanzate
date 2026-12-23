"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { GitBranch } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import React, { useTransition } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import { EmptyState } from "@/features/global/components/empty-state/empty-state";
import { IndustrialTableShell } from "@/features/global/components/industrial-table";
import { ListFooter } from "@/features/global/components/list-footer/list-footer";
import { useListKeyboardNav } from "@/features/global/hooks/use-list-keyboard-nav";
import { modalDepth } from "@/features/global/stores/modal-depth";
import { isTypingInInput } from "@/features/global/utils/is-typing-in-input";
import { cn } from "@/features/shadcn/utils/cn";
import { BranchCardRow } from "@/features/stores/components/branch-card-row";
import { BranchListColumnHeader } from "@/features/stores/components/branch-list-column-header";
import { BRANCH_DEFAULT_PAGE_SIZE, BRANCH_DEFAULT_SORT } from "@/features/stores/constants";
import type { BranchListContainerProps } from "@/features/stores/types/components";

const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.05 },
    },
};

const itemVariants: Variants = {
    hidden: { opacity: 0, y: 10 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
    },
    exit: {
        opacity: 0,
        y: -10,
        transition: { duration: 0.2, ease: "easeIn" },
    },
};

export function BranchListContainer({
    branches,
    summaries = {},
    total,
    page,
    pageSize,
    storeId,
    subdomain,
    canManageStock = true,
}: BranchListContainerProps) {
    const [isPending, startTransition] = useTransition();
    const t = useTranslations("store.branches");
    const { selectedIndex, selectedRowRef } = useListKeyboardNav({ items: branches });

    const [searchParams, setSearchParams] = useQueryStates(
        {
            search: parseAsString.withDefault(""),
            sort: parseAsString.withDefault(BRANCH_DEFAULT_SORT),
            page: parseAsInteger.withDefault(1),
            pageSize: parseAsInteger.withDefault(BRANCH_DEFAULT_PAGE_SIZE),
        },
        { shallow: false },
    );


    const hasActiveFilters = searchParams.search !== "" || searchParams.sort !== BRANCH_DEFAULT_SORT;

    const handlePageChange = (newPage: number) => {
        startTransition(() => {
            setSearchParams({ page: newPage });
        });
    };

    const handlePageSizeChange = (newSize: string) => {
        startTransition(() => {
            setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
        });
    };

    const totalPages = Math.ceil(total / pageSize);

    // In-row edit shortcut — use data attribute to find selected row, avoiding motion.div ref forwarding issues
    useHotkeys('e', (e) => {
        if (isTypingInInput() || modalDepth.get() > 0) return;
        const row = document.querySelector('[data-kb-selected="true"]') as HTMLElement | null;
        if (!row) return;
        e.preventDefault();
        const btn = row.querySelector('[data-keyboard-edit]') as HTMLElement | null;
        btn?.click();
    }, { enableOnFormTags: true });

    // Pagination shortcuts
    useHotkeys('comma', (e) => {
        if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
        e.preventDefault();
        handlePageChange(page - 1);
    }, { enableOnFormTags: true });

    useHotkeys('period', (e) => {
        if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
        e.preventDefault();
        handlePageChange(page + 1);
    }, { enableOnFormTags: true });

    return (
        <div className="flex w-full flex-col gap-6 grow">
            <div
                className={cn(
                    "flex flex-1 flex-col gap-1.5 transition-opacity duration-200",
                    isPending && "opacity-60 pointer-events-none",
                )}
            >
                {branches.length === 0 ? (
                    <EmptyState
                        icon={<GitBranch className="h-4 w-4" />}
                        title={t("emptyTitle")}
                        description={hasActiveFilters ? t("emptyFiltered") : t("emptyDefault")}
                    />
                ) : (
                    <IndustrialTableShell>
                        <BranchListColumnHeader />
                        <motion.div
                            variants={containerVariants}
                            initial="hidden"
                            animate="visible"
                            className="flex flex-col divide-y divide-border"
                        >
                            <AnimatePresence mode="sync" initial={false}>
                                {branches.map((branch, index) => (
                                    <motion.div
                                        key={branch.id}
                                        ref={selectedIndex === index ? (selectedRowRef as React.RefObject<HTMLDivElement>) : undefined}
                                        data-kb-selected={selectedIndex === index ? "true" : undefined}
                                        variants={itemVariants}
                                        initial="hidden"
                                        animate="visible"
                                        exit="exit"
                                        className={cn(selectedIndex === index ? 'relative z-10 ring-2 ring-inset ring-primary' : undefined)}
                                    >
                                        <BranchCardRow
                                            branch={branch}
                                            summary={summaries[branch.id] ?? { cashRegisterCount: 0, openShiftCount: 0, activeEmployeeCount: 0 }}
                                            storeId={storeId}
                                            subdomain={subdomain}
                                            canManageStock={canManageStock}
                                        />
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </motion.div>
                    </IndustrialTableShell>
                )}
            </div>
            <ListFooter
                currentPage={page}
                pageSize={pageSize}
                totalItems={total}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
                isPending={isPending}
            />
        </div>
    );
}
