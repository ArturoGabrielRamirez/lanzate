import { createContext } from "react";

import type { StorePageHeaderOverrideContextValue } from "@/features/stores/types/store-page-header-override.types";

export const StorePageHeaderOverrideContext =
  createContext<StorePageHeaderOverrideContextValue | null>(null);
