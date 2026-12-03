"use client";

import { useState } from "react";

import { PaymentsAccordionContext } from "@/features/stores/contexts/payments-accordion-context";
import type { PaymentsAccordionSection } from "@/features/stores/types/payments-accordion.types";

export function PaymentsAccordionProvider({
  children,
  initialSection = "payment",
}: {
  children: React.ReactNode;
  initialSection?: PaymentsAccordionSection;
}) {
  const [expanded, setExpanded] = useState<PaymentsAccordionSection | null>(initialSection);

  function toggle(section: PaymentsAccordionSection) {
    setExpanded((prev) => (prev === section ? null : section));
  }

  return (
    <PaymentsAccordionContext.Provider value={{ expanded, toggle }}>
      {children}
    </PaymentsAccordionContext.Provider>
  );
}
