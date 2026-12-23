"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import { ClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ActivityLogCardRow } from "@/features/activity-log/components/activity-log-card-row";
import { ActivityLogColumnHeader } from "@/features/activity-log/components/activity-log-column-header";
import { ActivityLogFooter } from "@/features/activity-log/components/activity-log-footer";
import type { ActivityLogContainerProps } from "@/features/activity-log/types";
import { EmptyState } from "@/features/global/components/empty-state/empty-state";
import { IndustrialTableShell } from "@/features/global/components/industrial-table";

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
  initialEntries: entries,
  initialTotal,
  page,
  pageSize,
  subdomain,
}: ActivityLogContainerProps) {
  const t = useTranslations("activityLog");

  return (
    <div className="flex w-full flex-col gap-4 grow">
      <div className="flex flex-1 flex-col gap-1.5">
        {entries.length === 0 ? (
          <EmptyState
            icon={<ClockIcon className="h-4 w-4" />}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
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
        )}
      </div>

      {/* The footer (paginator) is the last child: this container holds the total the server fetched */}
      <ActivityLogFooter total={initialTotal} page={page} pageSize={pageSize} />
    </div>
  );
}
