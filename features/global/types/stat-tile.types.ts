import type { IconVariant } from '@/features/global/types/details-card.types';

import type { ReactNode } from 'react';

export type StatTileProps = {
  /** A bare muted glyph next to the label, or, with `iconVariant`, a tinted box on top of the tile. */
  icon?: ReactNode;
  /** Puts the icon in a tinted box (timeline steps, status) instead of a bare glyph. */
  iconVariant?: IconVariant;
  /** Muted caption above the value. */
  label?: string;
  /** The solid figure or text of the tile. */
  value: ReactNode;
  /** Muted caption under the value (a date, a state). */
  description?: ReactNode;
  /** `center` stacks everything in the middle, as the steps of a timeline do. Default `start`. */
  align?: 'start' | 'center';
  /** Mono tabular figure (default, for numbers). `false` for a plain text value such as a step name. */
  mono?: boolean;
  /** A soft ring that pulses around the icon box: the step that is happening now. Needs `iconVariant`. */
  pulse?: boolean;
  /** Faded tile, for something that has not happened yet. */
  dimmed?: boolean;
  /** Tints the border and the figure: `primary` (orange), `warning` (amber) or `destructive` (red). */
  tone?: 'primary' | 'warning' | 'destructive';
  /** The primary tint on the border only (older spelling of `tone="primary"` without the figure). */
  highlight?: boolean;
  tooltip?: string;
  className?: string;
};
