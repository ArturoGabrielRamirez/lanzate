
import type { AuthCardProps } from "@/features/auth/types/components";
import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from "@/features/global/components/base-card";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";

/**
 * AuthCard Component
 *
 * A server component wrapper for authentication forms that provides consistent
 * styling and layout across all auth pages (login, signup, password reset, etc.).
 *
 * Features:
 * - Server component (default - no "use client")
 * - Uses shadcn Card components for consistent UI
 * - Supports heading for card title
 * - Supports description for subtitle/helper text
 * - Supports footer links (e.g., "Don't have an account? Sign up")
 * - Accepts children prop to wrap form components
 * - Consistent padding, spacing, and styling
 *
 * @example
 * ```tsx
 * import { AuthCard } from '@/features/auth/components/AuthCard';
 * import { LoginForm } from '@/features/auth/components/LoginForm';
 * import { Link } from '@/i18n/navigation';
 *
 * export function LoginPage() {
 *   return (
 *     <AuthCard
 *       heading="Welcome Back"
 *       description="Sign in to your account to continue"
 *       footer={
 *         <div className="flex gap-2 items-center justify-center">
 *           <span className="text-sm text-gray-600">Don't have an account?</span>
 *           <Link href="/signup" className="text-sm text-blue-500 hover:underline">
 *             Sign up
 *           </Link>
 *         </div>
 *       }
 *     >
 *       <LoginForm />
 *     </AuthCard>
 *   );
 * }
 * ```
 */
export function AuthCard({
  heading,
  description,
  footer,
  children,
  className,
}: AuthCardProps) {
  return (
    <BaseCard className={className} variant="ghost">
      {(heading || description) && (
        <BaseCardHeader
          title={heading && <Title size="lg" className="border-none mb-2 pb-0">{heading}</Title>}
          description={description && <Typography variant="p" className="text-muted-foreground">{description}</Typography>}
        />
      )}
      <BaseCardContent>{children}</BaseCardContent>
      {footer && <BaseCardFooter className="flex flex-col gap-2" divided>{footer}</BaseCardFooter>}
    </BaseCard>
  );
}
