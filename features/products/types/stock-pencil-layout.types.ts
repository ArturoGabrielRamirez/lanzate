import type { ReactNode } from 'react';

export type StockPencilAlign = 'inline' | 'end';

export interface StockPencilLayoutProps {
  /** `inline`: next to the value. `end`: centered value, pencil at the right edge of the cell. */
  align?: StockPencilAlign;
  pencil: ReactNode;
  /** The stock value. */
  children: ReactNode;
}
