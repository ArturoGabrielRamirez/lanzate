import type { ReactNode } from 'react';

export interface AutoHideHeaderState {
  /** Whether the header is currently visible on screen */
  isVisible: boolean;
  /** Manually override visibility (e.g. force-show from elsewhere) */
  setVisible: (visible: boolean) => void;
}

export interface AutoHideHeaderProps {
  /** Whether the header is on screen (true) or slid away above it (false) */
  isVisible: boolean;
  /**
   * Element to render. 'header' when this is the page header itself; 'div' to wrap a header
   * that already renders its own <header> (so there is never a header inside a header).
   */
  as?: 'header' | 'div';
  className?: string;
  children: ReactNode;
}

export type ScrollAutoHideHeaderProps = Omit<AutoHideHeaderProps, 'isVisible'>;
