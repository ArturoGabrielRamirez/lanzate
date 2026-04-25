"use client";

import { useContext } from "react";

import { PosAccordionContext } from "@/features/stores/contexts/pos-accordion-context";
import type { PosAccordionSection } from "@/features/stores/types/pos-accordion.types";

export function usePosAccordionSection(section: PosAccordionSection) {
  const ctx = useContext(PosAccordionContext);
  if (!ctx)
    throw new Error(
      "usePosAccordionSection must be used inside PosAccordionProvider",
    );
  return {
    isExpanded: ctx.expanded === section,
    toggle: () => ctx.toggle(section),
  };
}
