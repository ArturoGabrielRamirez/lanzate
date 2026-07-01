import { requireAuth } from "@/features/auth/utils";
import { ConnectedAccountsView } from "@/features/auth/components/ConnectedAccountsView";

/**
 * ConnectedAccountsContent Component
 *
 * Async server component that reads the authenticated user's linked identities
 * and delegates rendering to ConnectedAccountsView.
 *
 * Fetches auth state internally so the parent page can wrap it in a Suspense
 * boundary with a skeleton loader.
 *
 * Delegates all rendering to ConnectedAccountsView so that component can be
 * tested without mocking server-only utilities.
 */
export async function ConnectedAccountsContent() {
  const { authUser } = await requireAuth();

  return <ConnectedAccountsView identities={authUser.identities ?? []} />;
}
