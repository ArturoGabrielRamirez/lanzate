import { createContext } from "react";

import type { SectionSidebarContextValue } from "@/features/global/types/section-sidebar.types";

export const SectionSidebarContext = createContext<SectionSidebarContextValue | null>(null);
