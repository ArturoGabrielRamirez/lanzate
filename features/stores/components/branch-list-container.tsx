"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { GitBranch } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryState, useQueryStates } from "nuqs";
import React, { useEffect, useState, useTransition } from "react";
import { useHotkeys } from "react-hotkeys-hook";

import { EmptyState } from "@/features/global/components/empty-state/empty-state";
import { IndustrialTableShell } from "@/features/global/components/industrial-table";
import { ListPagination } from "@/features/global/components/pagination/list-pagination";
import { useListKeyboardNav } from "@/features/global/hooks/use-list-keyboard-nav";
import { modalDepth } from "@/features/global/stores/modal-depth";
import { isTypingInInput } from "@/features/global/utils/is-typing-in-input";
import { cn } from "@/features/shadcn/utils/cn";
import { BranchCardDefault } from "@/features/stores/components/branch-card-default";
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
    total,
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

    // Layout is written by BranchFilters (shallow), we only read here.
    // NuqsAdapter lives in the root layout which has no searchParams in App Router,
    // so nuqs can't resolve the URL value during SSR — it always returns the default.
    // We defer to the client-side value after mount to avoid hydration mismatches.
    const [layout] = useQueryState("layout", parseAsString.withDefault("row"));
    const [isMounted, setIsMounted] = useState(false);
    useEffect(() => { setIsMounted(true); }, []);
    const effectiveLayout = isMounted ? layout : "row";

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

    const totalPages = Math.ceil(total / searchParams.pageSize);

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
        handlePageChange(searchParams.page - 1);
    }, { enableOnFormTags: true });

    useHotkeys('period', (e) => {
        if (isTypingInInput() || modalDepth.get() > 0 || totalPages <= 1) return;
        e.preventDefault();
        handlePageChange(searchParams.page + 1);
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
                ) : effectiveLayout === "row" ? (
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
                                        <BranchCardRow branch={branch} storeId={storeId} subdomain={subdomain} canManageStock={canManageStock} />
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </motion.div>
                    </IndustrialTableShell>
                ) : (
                    <motion.div
                        variants={containerVariants}
                        initial="hidden"
                        animate="visible"
                        className="flex flex-col gap-3 md:grid md:grid-cols-2 lg:grid-cols-3"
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
                                    className={cn(selectedIndex === index ? 'ring-2 ring-primary rounded-lg' : undefined)}
                                >
                                    <BranchCardDefault branch={branch} storeId={storeId} subdomain={subdomain} canManageStock={canManageStock} />
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    </motion.div>
                )}
            </div>
            <ListPagination
                currentPage={searchParams.page}
                pageSize={searchParams.pageSize}
                totalItems={total}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
                isPending={isPending}
            />
        </div>
    );
}
