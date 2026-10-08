/**
 * PrivateHeader component type definitions
 */

import type { ReactNode } from 'react';

/**
 * Navigation link structure used in PrivateHeader
 */
export interface NavLink {
  /** Route path (e.g., '/dashboard') */
  href: string;
  /** Display label (translated) */
  label: string;
  /** Unique key for React list rendering */
  key: string;
}

/**
 * Props for PrivateHeader component
 *
 * Currently optional as PrivateHeader works without props,
 * but available for future customization needs.
 */
export interface PrivateHeaderProps {
  /** Optional CSS class for styling customization */
  className?: string;
}

/**
 * Props for StoreHeaderWrapper component
 *
 * Client component that conditionally renders the store header
 * based on the current route.
 */
export interface StoreHeaderWrapperProps {
  children: ReactNode;
}

/**
 * Props for ProfileHeaderWrapper component
 *
 * Client component that conditionally renders the profile header
 * based on the current route.
 */
export interface ProfileHeaderWrapperProps {
  children: ReactNode;
}

/**
 * Props for PrivateHeaderProvider component
 */
export interface PrivateHeaderProviderProps {
  children: ReactNode;
}

/**
 * Context value exposing whether the private header is currently visible
 * (deployed) or hidden (scrolled away). Consumed by the header itself to
 * drive its show/hide animation, and by other parts of the app that need
 * to react to the header's visibility (e.g. adjust spacing or sync UI).
 */
export interface PrivateHeaderContextValue {
  /** Whether the header is currently visible on screen */
  isVisible: boolean;
  /** Manually override visibility (e.g. force-show from elsewhere) */
  setVisible: (visible: boolean) => void;
}
