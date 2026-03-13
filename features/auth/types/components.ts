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
