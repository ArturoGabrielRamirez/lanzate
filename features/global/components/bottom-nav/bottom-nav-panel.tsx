"use client";

import { AnimatePresence, motion } from "motion/react";

import { IndustrialCard } from "@/features/global/components/industrial-card";
import type { BottomNavPanelProps } from "@/features/global/types/bottom-nav.types";

export function BottomNavPanel({ activePanel, content }: BottomNavPanelProps) {
  return (
    <AnimatePresence mode="wait">
      {activePanel && content && (
        <motion.div
          key="bottom-nav-panel"
          initial={{
            opacity: 0,
            scaleY: 0.9,
            scaleX: 0.95,
            height: 0,
            originY: 1,
            originX: 0.5,
          }}
          animate={{
            opacity: 1,
            scaleY: 1,
            scaleX: 1,
            height: "auto",
            originY: 1,
            originX: 0.5,
          }}
          exit={{
            opacity: 0,
            scaleY: 0.9,
            scaleX: 0.95,
            height: 0,
            originY: 1,
            originX: 0.5,
          }}
          transition={{
            duration: 0.3,
            ease: [0.45, 0, 0.25, 1],
          }}
          style={{ transformOrigin: "bottom center" }}
          className="overflow-hidden mb-2 w-full"
        >
          <IndustrialCard className="bg-card/55 backdrop-blur-xl">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={activePanel}
                initial={{ opacity: 0, scale: 0.96, filter: "blur(10px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 0.95, filter: "blur(12px)" }}
                transition={{ duration: 0.2, ease: [0.42, 0, 0.58, 1] }}
                className="py-1"
              >
                {content}
              </motion.div>
            </AnimatePresence>
          </IndustrialCard>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
