"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { GitBranch } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState, useTransition } from "react";

/* import { AccessGate, useAccessManager } from "@/features/access/components";
import { Button } from "@/features/global/components/button/button"; */
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { ListPagination } from "@/features/global/components/pagination/list-pagination";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { cn } from "@/features/shadcn/utils/cn";
import { BranchCardDefault } from "@/features/stores/components/branch-card-default";
import { BranchCardRow } from "@/features/stores/components/branch-card-row";
import { BranchFilters } from "@/features/stores/components/branch-filters";
/* import { CreateBranchForm } from "@/features/stores/components/create-branch-form"; */
import type { BranchListContainerProps } from "@/features/stores/types/components";
/* import { DEFAULT_ACCOUNT_TYPE, getBranchesPerStoreLimit, hasReachedBranchesPerStoreLimit } from "@/features/subscriptions/config"; */

/* import type { AccountType } from "@prisma/client"; */

// Animation variants (same as product list)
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

/**
 * BranchListContainer Component
 *
 * Client component that manages URL state (nuqs) for branch listing.
 * Handles search, sort, and pagination with optimistic transitions.
 */
export function BranchListContainer({
    branches,
    total,
    storeId,
    subdomain,
}: BranchListContainerProps) {
    const [isPending, startTransition] = useTransition();
    const [layout, setLayout] = useState<'row' | 'grid'>('row');
    /* const { user } = useAccessManager(); */
    const t = useTranslations('store.branches');

    useEffect(() => {
        if (window.innerWidth < 768) setLayout('grid');
    }, []);

    /* const accountType = (user?.roles?.[0] ?? DEFAULT_ACCOUNT_TYPE) as AccountType;
    const branchesLimit = getBranchesPerStoreLimit(accountType);
    const isBranchLimitReached = hasReachedBranchesPerStoreLimit(accountType, total);
    const branchLimitTooltip = isBranchLimitReached
        ? (branchesLimit === Infinity
            ? t('limitTooltipUnlimited')
            : t('limitTooltip', { limit: branchesLimit }))
        : undefined; */

    const [searchParams, setSearchParams] = useQueryStates(
        {
            search: parseAsString.withDefault(""),
            sort: parseAsString.withDefault("createdAt-desc"),
            page: parseAsInteger.withDefault(1),
            pageSize: parseAsInteger.withDefault(5),
        },
        { shallow: false },
    );

    const handleSearchChange = (search: string) => {
        startTransition(() => {
            setSearchParams({ search, page: 1 });
        });
    };

    const handleSortChange = (sort: string) => {
        startTransition(() => {
            setSearchParams({ sort, page: 1 });
        });
    };

    const handleClearFilters = () => {
        startTransition(() => {
            setSearchParams({ search: "", sort: "createdAt-desc", page: 1 });
        });
    };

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

    const hasActiveFilters =
        searchParams.search !== "" || searchParams.sort !== "createdAt-desc";

    return (
        <div className="flex w-full flex-col gap-6 grow">
            <div className="flex flex-1 flex-col gap-4">
                <BranchFilters
                    search={searchParams.search}
                    sort={searchParams.sort}
                    isPending={isPending}
                    layout={layout}
                    onSearchChange={handleSearchChange}
                    onSortChange={handleSortChange}
                    onClearFilters={handleClearFilters}
                    onLayoutChange={setLayout}
                />
                <div
                    className={cn(
                        "flex w-full flex-col gap-1.5 transition-opacity duration-200",
                        isPending && "opacity-60 pointer-events-none",
                    )}
                >
                    {branches.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-24">
                            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50 ring-1 ring-border shadow-sm">
                                <GitBranch className="h-8 w-8 text-muted-foreground" />
                            </div>
                            <h3 className="mb-2 text-xl font-semibold tracking-tight">
                                {t('emptyTitle')}
                            </h3>
                            <p className="max-w-100 text-center text-sm text-muted-foreground leading-relaxed">
                                {hasActiveFilters
                                    ? t('emptyFiltered')
                                    : t('emptyDefault')}
                            </p>
                        </div>
                    ) : (
                        <>
                            {layout === 'row' && (
                                <BaseSurface
                                    grainy
                                    rounded="md"
                                    variant="muted"
                                    padding="sm"
                                    className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1.5fr_160px] items-center"
                                >
                                    <Typography variant="muted">{t('colBranch')}</Typography>
                                    <Typography variant="muted" className="border-l border-border text-center">{t('colAddress')}</Typography>
                                    <Typography variant="muted" className="border-l border-border text-center">{t('colContact')}</Typography>
                                    <Typography variant="muted" className="border-l border-border text-center">{t('colSchedule')}</Typography>
                                    <Typography variant="muted" className="border-l border-border text-center">{t('colActions')}</Typography>
                                </BaseSurface>
                            )}
                            <motion.div
                                variants={containerVariants}
                                initial="hidden"
                                animate="visible"
                                className={cn(
                                    layout === 'row'
                                        ? "flex flex-col gap-2"
                                        : "flex flex-col gap-3 md:grid md:grid-cols-2 lg:grid-cols-3",
                                )}
                            >
                                <AnimatePresence mode="popLayout" initial={false}>
                                    {branches.map((branch) => (
                                        <motion.div
                                            key={branch.id}
                                            variants={itemVariants}
                                            initial="hidden"
                                            animate="visible"
                                            exit="exit"
                                            layout
                                        >
                                            {layout === 'row' ? (
                                                <BranchCardRow
                                                    branch={branch}
                                                    storeId={storeId}
                                                    subdomain={subdomain}
                                                />
                                            ) : (
                                                <BranchCardDefault
                                                    branch={branch}
                                                    storeId={storeId}
                                                    subdomain={subdomain}
                                                />
                                            )}
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </motion.div>
                        </>
                    )}
                </div>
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
