"use client";

import { AnimatePresence } from "framer-motion";
import { History } from "lucide-react";
import * as motion from "motion/react-client";

import { Badge } from "@/features/global/components/badge/badge";
import { BaseCardHeader } from "@/features/global/components/base-card";
import { TimelineExpandToggle } from "@/features/global/components/timeline";
import { Title } from "@/features/global/components/typography/title/title";
import { useBaseCardContext } from "@/features/global/hooks/use-base-card-context";
import { ProductTimelineMini } from "@/features/products/components/admin-detail/product-timeline-mini";
import type { ProductTimelineHeaderProps } from "@/features/products/types/components";
import { cn } from "@/features/shadcn/utils/cn";

export function ProductTimelineHeader({
  allItems,
  statusLabel,
  statusBadgeVariant,
}: ProductTimelineHeaderProps) {
  const { expanded } = useBaseCardContext();

  return (
    <BaseCardHeader
      icon={<History className="text-muted-foreground size-5" />}
      title={
        <div className="flex items-center gap-3">
          <Title size="xs" className="text-muted-foreground">
            Ciclo de vida del producto
          </Title>
          <Badge variant={statusBadgeVariant} size="sm">
            {statusLabel}
          </Badge>
        </div>
      }
      action={
        <div className="flex items-center gap-4 h-9 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            {!expanded && (
              <motion.div
                key="mini-timeline-container"
                className="flex items-center gap-4 h-full"
                initial={{ opacity: 0, x: 10, filter: "blur(8px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: 10, filter: "blur(8px)" }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              >
                <ProductTimelineMini allItems={allItems} />
                <div className="w-px bg-border grow self-stretch" />
              </motion.div>
            )}
          </AnimatePresence>
          <TimelineExpandToggle
            ariaLabel="Expandir timeline"
            ariaLabelExpanded="Colapsar timeline"
          />
        </div>
      }
      className={cn(expanded && "border-b border-border/50")}
    />
  );
}
