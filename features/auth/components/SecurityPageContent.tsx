import { requireAuth } from "@/features/auth/utils";
import { SecurityPageView } from "@/features/auth/components/SecurityPageView";

/**
 * SecurityPageContent Component
 *
 * Async server component that detects which password management form to show
 * based on the authenticated user's identity type.
 *
 * Fetches auth state internally so the parent page can wrap it in a Suspense
 * boundary with a skeleton loader.
 *
 * Delegates all rendering to SecurityPageView so that component can be tested
 * without mocking server-only utilities.
 */
export async function SecurityPageContent() {
  const { authUser } = await requireAuth();

  const hasPasswordIdentity =
    authUser.user_metadata?.has_password === true ||
    (authUser.identities?.some((identity) => identity.provider === "email") ?? false);

  return <SecurityPageView hasPasswordIdentity={hasPasswordIdentity} />;
}
