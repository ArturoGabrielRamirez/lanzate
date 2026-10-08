/**
 * Buyer Profile Page — Storefront
 *
 * Protected route: only accessible to authenticated buyers.
 * Unauthenticated users are redirected to /login with a redirect param
 * so they land back here after signing in.
 *
 * Read-only account summary (avatar, name, email, member since) — this is
 * the buyer's own account info, scoped to this store's storefront. It is
 * intentionally not the merchant/admin profile settings surface.
 *
 * Inherits the storefront shell layout (header, footer, theme CSS variables)
 * from app/[locale]/s/[subdomain]/layout.tsx.
 */

import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getUserBySupabaseId } from '@/features/auth/data'
import { BaseCard, BaseCardContent } from '@/features/global/components/base-card/base-card'
import { Container } from '@/features/global/components/container'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title'
import { Button } from '@/features/shadcn/components/ui/button'
import type { ProfilePageParams } from '@/features/storefront/types/storefront.types'
import { getStorePublicDataAction } from '@/features/stores/actions'
import { Link } from '@/i18n/navigation'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata({ params }: ProfilePageParams) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'storefront.profile' })
  return { title: t('pageTitle') }
}

export default async function StorefrontProfilePage({ params }: ProfilePageParams) {
  const { subdomain, locale } = await params
  const t = await getTranslations('storefront.profile')

  // ── Auth check ────────────────────────────────────────────────────────────
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/login?redirect=/s/${subdomain}/profile`)
  }

  // ── Resolve store ─────────────────────────────────────────────────────────
  const storeResult = await getStorePublicDataAction(subdomain)
  if (storeResult.hasError || !storeResult.payload) {
    notFound()
  }
  const { store } = storeResult.payload

  // ── Resolve DB user ───────────────────────────────────────────────────────
  let dbUser
  try {
    dbUser = await getUserBySupabaseId(user.id)
  } catch {
    redirect(`/login?redirect=/s/${subdomain}/profile`)
  }

  const displayName = dbUser.displayName || dbUser.username
  const initial = displayName.charAt(0).toUpperCase()
  const memberSince = new Date(dbUser.createdAt).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
  })

  return (
    <Container innerClassName="py-8">
      <div className="space-y-6 mx-auto max-w-lg">
        <div>
          <Title as="h1" size="lg" className="border-none pb-0" style={{ color: 'var(--sf-text)' }}>
            {t('title')}
          </Title>
          <Text
            className="mt-1"
            style={{ color: 'color-mix(in srgb, var(--sf-text) 65%, transparent)' }}
          >
            {t('subtitle', { name: store.name })}
          </Text>
        </div>

        <BaseCard
          style={{
            backgroundColor: 'var(--sf-bg)',
            borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
          }}
        >
          <BaseCardContent className="flex flex-col items-center gap-4 py-8 text-center">
            <span
              className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full text-2xl font-bold text-white"
              style={!dbUser.avatarUrl ? { backgroundColor: 'var(--sf-primary)' } : undefined}
            >
              {dbUser.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={dbUser.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </span>

            <div className="space-y-1">
              <p className="text-lg font-semibold" style={{ color: 'var(--sf-text)' }}>
                {displayName}
              </p>
              <p style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
                {dbUser.email}
              </p>
            </div>

            <p
              className="text-xs"
              style={{ color: 'color-mix(in srgb, var(--sf-text) 50%, transparent)' }}
            >
              {t('memberSince', { date: memberSince })}
            </p>

            <Button
              asChild
              variant="outline"
              className="mt-2"
              style={{
                color: 'var(--sf-text)',
                borderColor: 'color-mix(in srgb, var(--sf-text) 20%, transparent)',
              }}
            >
              <Link href={`/s/${subdomain}/my-orders`}>{t('viewOrders')}</Link>
            </Button>
          </BaseCardContent>
        </BaseCard>
      </div>
    </Container>
  )
}
