import type { ReactNode } from "react";

export interface DragScrollProps {
  children: ReactNode;
  /** Classes of the row: its layout and `overflow-x-auto`. */
  className?: string;
}
