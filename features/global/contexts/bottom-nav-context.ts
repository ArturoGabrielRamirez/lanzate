import { createContext } from "react";

import type { BottomNavContextValue } from "@/features/global/types/bottom-nav.types";

export const BottomNavContext = createContext<BottomNavContextValue | null>(
  null
);
