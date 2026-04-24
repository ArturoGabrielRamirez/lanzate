"use client";

import { useState } from "react";

import { PaymentsAccordionContext } from "@/features/stores/contexts/payments-accordion-context";
import type { PaymentsAccordionSection } from "@/features/stores/types/payments-accordion.types";

export function PaymentsAccordionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState<PaymentsAccordionSection | null>("payment");

  function toggle(section: PaymentsAccordionSection) {
    setExpanded((prev) => (prev === section ? null : section));
  }

  return (
    <PaymentsAccordionContext.Provider value={{ expanded, toggle }}>
      {children}
    </PaymentsAccordionContext.Provider>
  );
}
