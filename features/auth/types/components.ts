/**
 * Authentication Component Prop Types
 */

import type { ReactNode } from "react";

/**
 * AuthCardProps
 *
 * Props for the AuthCard wrapper component.
 */
export type AuthCardProps = {
  children: ReactNode;
  heading?: string;
  description?: string;
  footer?: ReactNode;
  className?: string;
};

export interface EditProfileDialogProps {
  email: string;
  trigger?: ReactNode;
}

/**
 * PasswordResetHandlerState
 *
 * The three lifecycle states of the PasswordResetHandler component.
 */
export type PasswordResetHandlerState = 'loading' | 'error' | 'success';

/**
 * PasswordResetHandlerErrorInfo
 *
 * Describes an error encountered during the token verification flow.
 */
export interface PasswordResetHandlerErrorInfo {
  message: string;
  showRequestLink: boolean;
}

/**
 * EmailChangePendingStatusProps
 *
 * Props for the EmailChangePendingStatus component which shows the pending
 * email change state with verification and cancel controls.
 */
export interface EmailChangePendingStatusProps {
  oldEmail: string;
  newEmail: string;
  expiresAt: string;
}
