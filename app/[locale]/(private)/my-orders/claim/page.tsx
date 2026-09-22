import { redirect } from 'next/navigation'

import { ClaimOrdersPanel } from '@/features/auth/components/claim-orders-panel'
import type { ClaimPageProps } from '@/features/auth/types'
import { Container } from '@/features/global/components/container/container'
import { getClaimableOrdersByEmailData } from '@/features/storefront/orders/data/get-claimable-orders-by-email.data'
import { createClient } from '@/lib/supabase/server'

export async function generateMetadata() {
  return { title: 'Vincular pedidos anteriores', robots: { index: false, follow: false } }
}

export default async function ClaimOrdersPage({ params }: ClaimPageProps) {
  const { locale } = await params

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/${locale}/login`)
  }

  const orders = await getClaimableOrdersByEmailData(user.email ?? '')

  if (orders.length === 0) {
    redirect(`/${locale}/my-orders`)
  }

  return (
    <Container innerClassName="py-8 md:py-12">
      <ClaimOrdersPanel orders={orders} locale={locale} />
    </Container>
  )
}
