import { createContext } from "react";

import type { PaymentsAccordionContextValue } from "@/features/stores/types/payments-accordion.types";

export const PaymentsAccordionContext =
  createContext<PaymentsAccordionContextValue | null>(null);
