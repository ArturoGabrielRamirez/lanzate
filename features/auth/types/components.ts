/**
 * Authentication Component Prop Types
 */

import type { ReactNode } from "react";
import type { UserIdentity } from "@supabase/supabase-js";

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
 * Includes confirmation state for each side of the dual-confirmation flow.
 */
export interface EmailChangePendingStatusProps {
  oldEmail: string;
  newEmail: string;
  expiresAt: string;
  createdAt: string;
  oldEmailConfirmed: boolean;
  newEmailConfirmed: boolean;
}

/**
 * EmailConfirmedHandlerState
 *
 * The four lifecycle states of the EmailConfirmedHandler component.
 * - loading: Parsing hash and establishing session
 * - error: Invalid/missing token or session error
 * - first: Old email confirmed, awaiting new email confirmation
 * - complete: Both sides confirmed, email change finalized
 */
export type EmailConfirmedHandlerState = 'loading' | 'error' | 'first' | 'complete';

/**
 * SecurityPageViewProps
 *
 * Props for the SecurityPageView presentational component which renders
 * the password management heading, description, and the appropriate form
 * based on whether the user already has a password identity.
 */
export type SecurityPageViewProps = {
  hasPasswordIdentity: boolean;
};

/**
 * SendStatus
 *
 * Lifecycle states for resend-confirmation UI flows.
 */
export type SendStatus = 'idle' | 'sent' | 'rate-limited';

export interface LoginPageMessageProps {
  message: string;
}

export interface LoginPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ message?: string; redirect?: string }>;
}

export interface LoginFormProps {
  redirectTo?: string;
}

/**
 * ConnectedAccountsViewProps
 *
 * Props for the ConnectedAccountsView presentational component that lists
 * all linked OAuth and email identities and provides an unlink action for
 * non-email providers.
 */
export type ConnectedAccountsViewProps = {
  identities: UserIdentity[];
};

/**
 * SignupFormProps
 *
 * Props for the SignupForm component.
 * defaultEmail is passed from the signup page when the ?email= query param
 * contains a valid, sanitized email address (e.g. from the post-checkout banner).
 */
export type SignupFormProps = {
  defaultEmail?: string;
  redirectTo?: string;
};

export type ClaimPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ count?: string; redirect?: string }>
}
