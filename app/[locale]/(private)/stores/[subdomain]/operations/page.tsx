import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import type { Metadata } from 'next'

interface OperationsPageProps {
  params: Promise<{ subdomain: string; locale: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const tTitle = await getTranslations('store.storePageHeader')
  const tDesc = await getTranslations('store.meta.branches')

  return {
    title: tTitle('operations'),
    description: tDesc('description'),
  }
}

export default async function OperationsPage({ params }: OperationsPageProps) {
  const { subdomain, locale } = await params
  redirect(`/${locale}/stores/${subdomain}/operations/branches`)
}
