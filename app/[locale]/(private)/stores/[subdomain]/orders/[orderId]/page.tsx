import { notFound } from 'next/navigation'

import { requireAuth } from '@/features/auth/utils'
import { ContainerInner } from '@/features/global/components/container'
import { getOwnedStoreBySubdomainData } from '@/features/stores/data'

interface OrderDetailPageProps {
  params: Promise<{ subdomain: string; orderId: string }>
}

export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
  const { subdomain, orderId } = await params

  await requireAuth()

  const store = await getOwnedStoreBySubdomainData(subdomain)
  if (!store) notFound()

  return (
    <ContainerInner>
      <div className="py-8">
        <p className="text-muted-foreground text-sm">Order {orderId}</p>
      </div>
    </ContainerInner>
  )
}
