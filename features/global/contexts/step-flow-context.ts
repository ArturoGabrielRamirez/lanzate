import { createContext } from "react";

import type { StepFlowContextValue } from "@/features/global/types/step-flow.types";

/** Lets an ActionButton "back" / "next" move the surrounding step flow without an onClick. Null outside a flow. */
export const StepFlowContext = createContext<StepFlowContextValue | null>(null);
