export type ListLayout = 'row' | 'grid';

export interface ListLayoutToggleProps {
  layout: ListLayout;
  onLayoutChange: (layout: ListLayout) => void;
  switchToGridLabel: string;
  switchToRowLabel: string;
}
