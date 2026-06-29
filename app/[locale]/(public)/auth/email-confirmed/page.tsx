import { AuthCard, EmailConfirmedHandler } from "@/features/auth/components";
import { Container } from "@/features/global/components/container";

export const dynamic = 'force-dynamic';

/**
 * EmailConfirmedPage - Email Change Confirmation Landing Page
 *
 * Rendered when the user clicks a Supabase email change confirmation link.
 * Moved into the (public) route group so it inherits the standard public
 * header and footer layout.
 *
 * Query params read by the EmailConfirmedHandler client component:
 * - message: tells the handler which step was confirmed (old email vs complete)
 * - requestId: used to mark oldEmailConfirmed in the DB (unauthenticated)
 *
 * force-dynamic ensures Next.js never caches this page since query params
 * vary per confirmation request.
 *
 * Route: /[locale]/auth/email-confirmed
 * Protection: Public route — accessible without an active session
 *
 * @example
 * Access via: /en/auth/email-confirmed?requestId=xxx&message=...
 */
export default function EmailConfirmedPage() {
  return (
    <Container innerClassName="py-8 md:py-12">
      <div className="w-full max-w-md mx-auto">
        <AuthCard>
          <EmailConfirmedHandler />
        </AuthCard>
      </div>
    </Container>
  );
}
