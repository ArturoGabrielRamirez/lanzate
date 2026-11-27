import type { ReactNode } from 'react';

export type StatTileProps = {
  icon?: ReactNode;
  label: string;
  value: string | number;
  highlight?: boolean;
  tooltip?: string;
  className?: string;
};
