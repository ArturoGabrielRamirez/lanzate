/**
 * Account Removed Page
 *
 * Public route — no authentication required to render it, but it still
 * expects (and clears) a live Supabase session.
 *
 * The private layout redirects here when `dbUser.isAnonymized = true`:
 * the account's 30-day deletion grace period ended and the SQL cron
 * already anonymized it, but the Supabase Auth user hasn't been purged
 * yet (that's Stage 6, which can lag up to ~a day — see
 * docs/account-store-branch-lifecycle.md §7). Until that purge runs, the
 * old session is still technically valid, so this page's only job is to
 * actually sign it out (AccountRemovedHandler) before sending the person
 * to /login with the same "account_deleted" message already shown when
 * someone watches the deletion complete live from /profile/danger.
 *
 * URL: /[locale]/account-removed
 */

import { AccountRemovedHandler } from '@/features/auth/components/AccountRemovedHandler';
import { StatusPageShell } from '@/features/landing/components/industrial/status-page-shell';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AccountRemovedPage() {
  return (
    <StatusPageShell tag="LANZATE — SESSION" eyebrow="01 / Session">
      <AccountRemovedHandler />
    </StatusPageShell>
  );
}
