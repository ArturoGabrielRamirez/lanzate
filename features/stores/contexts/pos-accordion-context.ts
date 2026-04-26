import { createContext } from "react";

import type { PosAccordionContextValue } from "@/features/stores/types/pos-accordion.types";

export const PosAccordionContext =
  createContext<PosAccordionContextValue | null>(null);
