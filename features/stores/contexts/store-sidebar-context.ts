import { createContext } from "react";

import type { StoreSidebarContextValue } from "@/features/stores/types/store-sidebar.types";

export const StoreSidebarContext = createContext<StoreSidebarContextValue | null>(null);
