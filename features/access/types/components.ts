/**
 * Access Control Component Props
 *
 * All component and provider prop types for the access feature.
 */

import type { UserSession, RolePermissionMap } from '@/features/access/types/access';

import type { ReactNode } from 'react';


/**
 * Props for AccessManagerProvider component
 *
 * Provides access control context to child components.
 */
export interface AccessManagerProviderProps {
  children: ReactNode;
  user: UserSession | null;
  rolePermissionMap?: RolePermissionMap;
  onUnauthorized?: () => void;
}

/**
 * Props for AccessGate component
 *
 * Controls visibility/interactivity of child content based on user roles and permissions.
 */
export interface AccessGateProps {
  children: ReactNode;
  /** External condition to allow/deny access (useful for numeric quotas) */
  when?: boolean;
  /** Avoid wrapper element; applies classes to the child via Radix Slot */
  asChild?: boolean;
  roles?: string | string[];
  permissions?: string | string[];
  requireAllRoles?: boolean;
  requireAllPermissions?: boolean;
  requireValidSession?: boolean;
  fallback?: ReactNode;
  onUnauthorized?: () => void;
  mode?: 'hide' | 'disable' | 'show-fallback';
  className?: string;
  disabledClassName?: string;
  tooltip?: string;
}

/**
 * Props for ConditionalWrapper component
 *
 * Wraps content with different wrappers based on access rights.
 */
export interface ConditionalWrapperProps {
  children: ReactNode;
  roles?: string | string[];
  permissions?: string | string[];
  requireAllRoles?: boolean;
  requireAllPermissions?: boolean;
  requireValidSession?: boolean;
  wrapper: (children: ReactNode) => ReactNode;
  fallbackWrapper?: (children: ReactNode) => ReactNode;
}

/**
 * Props for SessionGuard component
 *
 * Protects content requiring an active, valid session.
 */
export interface SessionGuardProps {
  children: ReactNode;
  fallback?: ReactNode;
  redirectTo?: string;
  onSessionExpired?: () => void;
}
