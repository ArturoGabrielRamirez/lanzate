"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { ClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  parseAsInteger,
  parseAsString,
  useQueryState,
  useQueryStates,
} from "nuqs";
import { useTransition } from "react";

import { ActivityLogCardDefault } from "@/features/activity-log/components/activity-log-card-default";
import { ActivityLogCardRow } from "@/features/activity-log/components/activity-log-card-row";
import { ActivityLogColumnHeader } from "@/features/activity-log/components/activity-log-column-header";
import { ACTIVITY_LOG_DEFAULTS } from "@/features/activity-log/constants";
import type {
  ActivityLogContainerProps,
  ActivityLogEntry,
} from "@/features/activity-log/types";
import { EmptyState } from "@/features/global/components/empty-state/empty-state";
import { IndustrialTableShell } from "@/features/global/components/industrial-table";
import { ListPagination } from "@/features/global/components/pagination/list-pagination";
import { cn } from "@/features/shadcn/utils/cn";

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

export function ActivityLogContainer({
  initialEntries,
  initialTotal,
  storeId: _storeId,
  subdomain,
}: ActivityLogContainerProps) {
  const t = useTranslations("activityLog");
  const [isPending, startTransition] = useTransition();
  const [layout] = useQueryState("layout", parseAsString.withDefault("row"));

  const [searchParams, setSearchParams] = useQueryStates(
    {
      page: parseAsInteger.withDefault(ACTIVITY_LOG_DEFAULTS.PAGE),
      pageSize: parseAsInteger.withDefault(ACTIVITY_LOG_DEFAULTS.PAGE_SIZE),
    },
    { shallow: false },
  );

  const handlePageChange = (newPage: number) => {
    const totalPages = Math.ceil(initialTotal / searchParams.pageSize);
    if (newPage < 1 || newPage > totalPages) return;
    startTransition(() => {
      setSearchParams({ page: newPage });
    });
  };

  const handlePageSizeChange = (newSize: string) => {
    startTransition(() => {
      setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
    });
  };

  const entries = initialEntries as ActivityLogEntry[];

  return (
    <div className="flex w-full flex-col gap-6 grow">
      <div
        className={cn(
          "flex flex-1 flex-col gap-1.5 transition-opacity duration-200",
          isPending && "opacity-60 pointer-events-none",
        )}
      >
        {entries.length === 0 ? (
          <EmptyState
            icon={<ClockIcon className="h-4 w-4" />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : layout === "row" ? (
          <IndustrialTableShell>
            <ActivityLogColumnHeader />
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className="flex flex-col divide-y divide-border"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {entries.map((entry) => (
                  <motion.div
                    key={entry.id}
                    variants={itemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                  >
                    <ActivityLogCardRow entry={entry} subdomain={subdomain} />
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
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {entries.map((entry) => (
                <motion.div
                  key={entry.id}
                  variants={itemVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  layout
                >
                  <ActivityLogCardDefault entry={entry} subdomain={subdomain} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      <ListPagination
        currentPage={searchParams.page}
        pageSize={searchParams.pageSize}
        totalItems={initialTotal}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isPending={isPending}
      />
    </div>
  );
}
