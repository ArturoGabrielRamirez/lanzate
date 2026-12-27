import { type Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { AuthCard } from '@/features/auth/components/AuthCard';
import { StoreContinueActions } from '@/features/auth/components/store-continue-actions';
import { StoreLoginContextBanner } from '@/features/auth/components/store-login-context-banner';
import { getStoreContinueViewService } from '@/features/auth/services/get-store-continue-view.service';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame';
import { MotionScope } from '@/features/landing/components/industrial/motion-scope';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.storeContinue');
  return {
    title: t('pageTitle'),
    // The address carries `sh`: never leak it in the Referer
    referrer: 'no-referrer',
    robots: { index: false, follow: false },
  };
}

/**
 * "Continue as..." screen of the store session handoff (spec 4.2).
 * Does nothing by itself: no code is issued until the person taps "Continue".
 */
export default async function StoreContinuePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const rawQuery = await searchParams;
  const query = Object.fromEntries(
    Object.entries(rawQuery).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );

  // The service never throws; redirect() is called outside of any try on purpose
  const result = await getStoreContinueViewService(locale, query);
  if ('redirect' in result) redirect(result.redirect);

  const { view } = result;
  const t = await getTranslations('auth.storeContinue');
  const tNav = await getTranslations('nav');

  return (
    <div className="w-full self-stretch">
      <MotionScope>
        <BlueprintFrame tag={`LANZATE — ${tNav('access').toUpperCase()}`} rev="REV. A">
          <SectionShell id="access" eyebrow={`01 / ${tNav('access')}`} last>
            <Reveal className="mx-auto w-full max-w-md">
              <AuthCard className="rounded-none border border-border bg-card shadow-none">
                <StoreLoginContextBanner context={view.store} label={t('title', { store: view.store.name })} />

                <div className="mb-6 flex min-w-0 items-center gap-3">
                  <Avatar
                    src={view.account.avatarUrl ?? undefined}
                    alt={view.account.username}
                    fallback={view.account.username.charAt(0).toUpperCase() || '?'}
                    size="md"
                  />
                  <div className="min-w-0">
                    <Text size="sm" tone="foreground" weight="medium" truncate flush>
                      {view.account.username}
                    </Text>
                    {view.account.email && (
                      <Text size="xs" truncate flush>
                        {view.account.email}
                      </Text>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  {/* A plain <a>: a Link would prefetch `issue` and generate a token nobody asked for */}
                  <Button asChild className="w-full">
                    <a href={view.continueUrl} autoFocus>
                      {t('continueAs', { name: view.account.username })}
                    </a>
                  </Button>
                  <StoreContinueActions loginUrl={view.loginUrl} storeName={view.store.name} />
                </div>

                <div className="mt-4 flex justify-center">
                  <Button asChild variant="link" size="xs" className="h-auto p-0">
                    <a href={view.backToStoreUrl}>{t('backToStore')}</a>
                  </Button>
                </div>
              </AuthCard>
            </Reveal>
          </SectionShell>
        </BlueprintFrame>
      </MotionScope>
    </div>
  );
}
