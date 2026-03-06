"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { GitBranch } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useTransition } from "react";

import { AccessGate, useAccessManager } from "@/features/access/components";
import { Button } from "@/features/global/components/button/button";
import { Pagination } from "@/features/global/components/pagination/pagination";
import { cn } from "@/features/shadcn/utils/cn";
import { BranchCardRow } from "@/features/stores/components/branch-card-row";
import { BranchFilters } from "@/features/stores/components/branch-filters";
import { CreateBranchForm } from "@/features/stores/components/create-branch-form";
import type { BranchListContainerProps } from "@/features/stores/types/components";
import { DEFAULT_ACCOUNT_TYPE, getBranchesPerStoreLimit, hasReachedBranchesPerStoreLimit } from "@/features/subscriptions/config";

import type { AccountType } from "@prisma/client";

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
}: BranchListContainerProps) {
    const [isPending, startTransition] = useTransition();
    const { user } = useAccessManager();

    const accountType = (user?.roles?.[0] ?? DEFAULT_ACCOUNT_TYPE) as AccountType;
    const branchesLimit = getBranchesPerStoreLimit(accountType);
    const isBranchLimitReached = hasReachedBranchesPerStoreLimit(accountType, total);
    const branchLimitTooltip = isBranchLimitReached
        ? `Alcanzaste el límite de ${branchesLimit === Infinity ? "sucursales" : branchesLimit} sucursales para tu plan. Mejorá tu suscripción para agregar más.`
        : undefined;

    const [searchParams, setSearchParams] = useQueryStates(
        {
            search: parseAsString.withDefault(""),
            sort: parseAsString.withDefault("createdAt-desc"),
            page: parseAsInteger.withDefault(1),
            pageSize: parseAsInteger.withDefault(10),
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

    const handlePageSizeChange = (newSize: number) => {
        startTransition(() => {
            setSearchParams({ pageSize: newSize, page: 1 });
        });
    };

    const hasActiveFilters =
        searchParams.search !== "" || searchParams.sort !== "createdAt-desc";

    return (
        <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
            <div className="flex flex-1 flex-col gap-2">
                <div className="flex items-center justify-end">
                    <AccessGate
                        when={!isBranchLimitReached}
                        mode="disable"
                        tooltip={branchLimitTooltip}
                        className="w-fit"
                    >
                        <CreateBranchForm
                            storeId={storeId}
                            trigger={<Button>Crear sucursal</Button>}
                        />
                    </AccessGate>
                </div>

                <BranchFilters
                    search={searchParams.search}
                    sort={searchParams.sort}
                    isPending={isPending}
                    onSearchChange={handleSearchChange}
                    onSortChange={handleSortChange}
                    onClearFilters={handleClearFilters}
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
                                Sin sucursales
                            </h3>
                            <p className="max-w-100 text-center text-sm text-muted-foreground leading-relaxed">
                                {hasActiveFilters
                                    ? "No se encontraron sucursales con los filtros aplicados. Intenta ajustar tu búsqueda."
                                    : "Aún no tienes sucursales registradas. Crea una para comenzar a gestionar tus puntos de venta."}
                            </p>
                        </div>
                    ) : (
                        <motion.div
                            variants={containerVariants}
                            initial="hidden"
                            animate="visible"
                            className="flex flex-col gap-2"
                        >
                            {/* Column header row */}
                            <div className="hidden md:flex items-center rounded-lg border bg-muted/40 px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ring-1 ring-border/50">
                                <div className="flex h-8 min-w-50 flex-1 items-center">
                                    Sucursal
                                </div>
                                <div className="flex flex-1 items-center">Dirección</div>
                                <div className="flex flex-1 items-center">Contacto</div>
                                <div className="flex flex-1 items-center">Horario</div>
                                <div className="flex w-25 items-center justify-end pr-2 text-right">
                                    Acciones
                                </div>
                            </div>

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
                                        <BranchCardRow branch={branch} />
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </motion.div>
                    )}
                </div>
            </div>

            {/* Pagination */}
            <div className="mt-auto pt-4 border-t border-border/40">
                <Pagination
                    currentPage={searchParams.page}
                    pageSize={searchParams.pageSize}
                    totalItems={total}
                    onPageChange={handlePageChange}
                    onPageSizeChange={handlePageSizeChange}
                    showRange
                />
            </div>
        </div>
    );
}
