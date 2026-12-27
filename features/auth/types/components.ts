/**
 * Authentication Component Prop Types
 */

import type { ClaimableOrder } from "@/features/auth/types/data";

import type { UserIdentity } from "@supabase/supabase-js";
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
  message?: string;
  error?: string;
  info?: string;
}

export interface LoginPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ message?: string; error?: string; info?: string; redirect?: string }>;
}

export interface LoginFormProps {
  redirectTo?: string;
  submitButtonClassName?: string;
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
 * AccountDetailsSectionProps
 *
 * Props for the read-only account facts card of /profile/account.
 */
export type AccountDetailsSectionProps = {
  email: string;
  emailVerified: boolean;
  userId: string;
  createdAt: Date | string;
  lastSignInAt: Date | string | null;
};

/**
 * EmailChangeFormProps
 *
 * Props for the email change card: the address in use now and whether it is verified.
 */
export type EmailChangeFormProps = {
  currentEmail: string;
  emailVerified: boolean;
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
  submitButtonClassName?: string;
};

/**
 * ClaimPageProps
 *
 * Props for the claim orders page. The `count` searchParam has been removed —
 * the page now fetches claimable orders server-side rather than relying on
 * a count passed via URL.
 */
export type ClaimPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ redirect?: string }>
}

/**
 * ClaimableOrderCardProps
 *
 * Props for the ClaimableOrderCard component which renders a single
 * claimable order row with an optional checkbox for selective mode.
 */
export type ClaimableOrderCardProps = {
  order: ClaimableOrder;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

/**
 * ClaimOrdersPanelProps
 *
 * Props for the ClaimOrdersPanel client component that manages the
 * three-mode claim flow (default, selective, reject).
 */
export type ClaimOrdersPanelProps = {
  orders: ClaimableOrder[];
  locale: string;
  /** Checked post-login destination (e.g. back to a store): claiming or
   *  dismissing goes there instead of the panel. */
  returnTo?: string;
};

/**
 * ClaimedOrdersBannerProps
 *
 * Props for the ClaimedOrdersBanner dismissible success banner
 * shown after a successful claim redirect to /profile/my-orders.
 */
export type ClaimedOrdersBannerProps = {
  claimedCount: number;
};

/**
 * MyOrdersPaginatorProps
 *
 * Props for the buyer-facing URL-based paginator on /profile/my-orders.
 */
export type GlobalBuyerOrderCardProps = {
  order: import('@/features/auth/types/data').GlobalBuyerOrder;
  isNew: boolean;
  isFirst: boolean;
};

export type MyOrdersPaginatorProps = {
  currentPage: number;
  pageSize: number;
  totalItems: number;
};

/**
 * GlobalMyOrdersPageProps
 *
 * Props for the global My Orders page at /[locale]/profile/my-orders.
 */
export type GlobalMyOrdersPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ claimed?: string; page?: string; pageSize?: string }>;
};
