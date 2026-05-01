"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Clock, ReceiptText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useTransition } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardExpandable,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { formatTime } from "@/features/global/utils/format-time";
import { cn } from "@/features/shadcn/utils/cn";
import { getBranchTodayOrdersAction } from "@/features/stores/actions/get-branch-today-orders.action";
import { BranchActivityTimelineBar } from "@/features/stores/components/branch-activity-timeline-bar";
import { TimelineOrderRow } from "@/features/stores/components/timeline-order-row";
import type { BranchTodayActivityTimelineProps } from "@/features/stores/types/branch-detail.types";
import { buildBranchActivityHours } from "@/features/stores/utils/branch-today-activity.utils";

export function BranchTodayActivityTimeline({
  branchId,
  storeId,
  subdomain,
  orders,
  openingHours,
}: BranchTodayActivityTimelineProps) {
  const t = useTranslations("store.branches.detail.todayActivity");
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [currentOrders, setCurrentOrders] = useState(orders);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const clockId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(clockId);
  }, []);

  useEffect(() => {
    const refreshId = window.setInterval(() => {
      startTransition(async () => {
        const result = await getBranchTodayOrdersAction(branchId, storeId);
        if (!result.hasError && result.payload) {
          setCurrentOrders(result.payload);
        }
      });
    }, 60_000);

    return () => window.clearInterval(refreshId);
  }, [branchId, storeId]);

  const hours = useMemo(
    () => buildBranchActivityHours(currentOrders, openingHours, now),
    [currentOrders, now, openingHours],
  );

  const currentHour = now.getHours() + now.getMinutes() / 60;
  const activeHour = Math.floor(currentHour);

  const visibleHours = useMemo(() => {
    const centerIndex = hours.findIndex((h) => h.hour === activeHour);
    if (centerIndex === -1) return hours.slice(0, 5);
    const maxStart = Math.max(0, hours.length - 5);
    const start = Math.min(maxStart, Math.max(0, centerIndex - 2));
    return hours.slice(start, start + 5);
  }, [hours, activeHour]);

  const firstVisibleHour = visibleHours[0]?.hour ?? 0;
  const lastVisibleHour = visibleHours[visibleHours.length - 1]?.hour ?? 23;
  const progress = Math.min(
    100,
    Math.max(
      0,
      ((currentHour - firstVisibleHour) /
        Math.max(1, lastVisibleHour - firstVisibleHour + 1)) *
        100,
    ),
  );

  return (
    <BaseCard
      rounded="md"
      padding="sm"
      size="sm"
      grainy
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className="overflow-hidden"
    >
      <BaseCardHeader
        icon={<Clock className="size-4 text-muted-foreground" />}
        title={
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex shrink-0 items-center gap-3">
              <Title size="xs">{t("title")}</Title>
              <Badge size="sm" variant="secondary">
                {formatTime(now)}
              </Badge>
              <Badge size="sm" variant={isPending ? "outline" : "success"}>
                {t(isPending ? "refreshing" : "live")}
              </Badge>
            </div>
          </div>
        }
        action={
          <div className="flex items-center gap-4">
            <BranchActivityTimelineBar
              visibleHours={visibleHours}
              activeHour={activeHour}
              progress={progress}
              onHourClick={() => setExpanded(true)}
            />
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={expanded ? t("collapse") : t("expand")}
              onClick={() => setExpanded((value) => !value)}
            >
              <ChevronDown
                className={cn(
                  "size-4 transition-transform",
                  expanded && "rotate-180",
                )}
              />
            </Button>
          </div>
        }
      />

      <BaseCardExpandable>
        <div className="flex flex-col gap-3 px-3 pb-3">
          <div className="flex items-center justify-between">
            <Typography variant="muted">{t("expandedTitle")}</Typography>
            <Badge size="sm" variant="outline">
              {t("orders", { count: currentOrders.length })}
            </Badge>
          </div>

          {currentOrders.length === 0 ? (
            <div className="flex items-center gap-3 rounded-md border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
              <ReceiptText className="size-4" />
              {t("empty")}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <AnimatePresence initial={false}>
                {hours
                  .filter((hour) => hour.orders.length > 0)
                  .map((hour) => (
                    <motion.div
                      key={hour.hour}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="flex flex-col gap-2"
                    >
                      <Typography variant="muted" className="text-xs">
                        {t("hourLabel", { hour: hour.label })}
                      </Typography>
                      {hour.orders.map((order) => (
                        <TimelineOrderRow
                          key={order.id}
                          order={order}
                          subdomain={subdomain}
                        />
                      ))}
                    </motion.div>
                  ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </BaseCardExpandable>
    </BaseCard>
  );
}
