import type { ReactNode } from 'react';

export type StockPencilAlign = 'inline' | 'start' | 'end';

export interface StockPencilLayoutProps {
  /** `inline`: next to the value. `start`: before the value, so the values end at the same edge (detail rows). `end`: centered value, pencil at the right edge of the cell. */
  align?: StockPencilAlign;
  pencil: ReactNode;
  /** The stock value. */
  children: ReactNode;
}
