"use client";

import { useContext } from "react";

import { PaymentsAccordionContext } from "@/features/stores/contexts/payments-accordion-context";
import type { PaymentsAccordionSection } from "@/features/stores/types/payments-accordion.types";

export function usePaymentsAccordionSection(section: PaymentsAccordionSection) {
  const ctx = useContext(PaymentsAccordionContext);
  if (!ctx)
    throw new Error(
      "usePaymentsAccordionSection must be used inside PaymentsAccordionProvider",
    );
  return {
    isExpanded: ctx.expanded === section,
    toggle: () => ctx.toggle(section),
  };
}
