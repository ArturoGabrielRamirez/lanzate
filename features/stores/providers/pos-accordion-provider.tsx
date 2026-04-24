"use client";

import { useState } from "react";

import { PosAccordionContext } from "@/features/stores/contexts/pos-accordion-context";
import type { PosAccordionSection } from "@/features/stores/types/pos-accordion.types";

export function PosAccordionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState<PosAccordionSection | null>("checkout");

  function toggle(section: PosAccordionSection) {
    setExpanded((prev) => (prev === section ? null : section));
  }

  return (
    <PosAccordionContext.Provider value={{ expanded, toggle }}>
      {children}
    </PosAccordionContext.Provider>
  );
}
