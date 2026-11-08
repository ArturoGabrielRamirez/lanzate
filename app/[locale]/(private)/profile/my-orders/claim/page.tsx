import { redirect } from 'next/navigation'

import { ClaimOrdersPanel } from '@/features/auth/components/claim-orders-panel'
import type { ClaimPageProps } from '@/features/auth/types'
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect'
import { getClaimableOrdersByEmailData } from '@/features/storefront/orders/data/get-claimable-orders-by-email.data'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata() {
  return { title: 'Vincular pedidos anteriores', robots: { index: false, follow: false } }
}

export default async function ClaimOrdersPage({ params, searchParams }: ClaimPageProps) {
  const { locale } = await params
  // Where the buyer was headed before signing in (e.g. back to a store);
  // after claiming or dismissing they go there instead of the panel
  const returnTo = safeAuthRedirectValue((await searchParams)?.redirect)

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/${locale}/login`)
  }

  const orders = await getClaimableOrdersByEmailData(user.email ?? '')

  if (orders.length === 0) {
    redirect(returnTo ?? `/${locale}/profile/my-orders`)
  }

  return <ClaimOrdersPanel orders={orders} locale={locale} returnTo={returnTo} />

}
