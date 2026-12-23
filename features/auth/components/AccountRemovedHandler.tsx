'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text';
import { clearDeviceAfterAccountDeletion } from '@/features/offline/services/clear-device-after-account-deletion';
import { useRouter } from '@/i18n/navigation';
import { createClient } from '@/lib/supabase/client';

/**
 * AccountRemovedHandler Component
 *
 * Mounted by the public /account-removed page, which the private layout
 * redirects to when it finds `dbUser.isAnonymized = true` — someone
 * returning with a stale-but-still-valid Supabase session after their
 * account's 30-day deletion grace period ended and the SQL cron
 * anonymized it, but before the Supabase Auth user itself gets purged
 * (Stage 6, which can run up to ~a day later — see
 * docs/account-store-branch-lifecycle.md §7).
 *
 * The private layout is a Server Component: it can redirect, but it can't
 * clear auth cookies. Only a client-side supabase.auth.signOut() actually
 * invalidates the session. Without this, redirecting straight to /login
 * would just bounce right back to /dashboard — proxy.ts sees a still-valid
 * JWT and treats /login as an auth route to redirect authenticated users
 * away from. This mirrors the exact sign-out sequence DangerZoneContainer
 * already runs when it detects anonymization live via polling; this page
 * covers the case where nobody was there to poll.
 */
export function AccountRemovedHandler() {
  const t = useTranslations('profile.accountRemoved');
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      await supabase.auth.signOut();
      await clearDeviceAfterAccountDeletion();
      router.replace('/login?message=account_deleted');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="flex flex-col items-center justify-center gap-4 py-8"
      role="status"
      aria-label={t('loading')}
    >
      <Spinner size="lg" className="text-primary" />
      <Text size="sm" weight="normal" tone="muted">
        {t('loading')}
      </Text>
    </div>
  );
}
