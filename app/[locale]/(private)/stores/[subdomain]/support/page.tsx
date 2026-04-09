import { getTranslations } from 'next-intl/server'
import { Headset } from 'lucide-react'

import { ContactForm } from '@/features/landing/components/contact-form'

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sidebar')
  return {
    title: t('support'),
  }
}

export default async function StoreSupportPage() {
  const t = await getTranslations('store.sidebar')

  return (
    <div className="max-w-lg mx-auto py-8 px-4">
      <div className="flex items-center gap-3 mb-2">
        <Headset className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-semibold text-foreground">{t('support')}</h1>
      </div>
      <p className="text-sm text-muted-foreground mb-8">
        ¿Tenés alguna consulta o problema? Escribinos y te respondemos a la brevedad.
      </p>
      <ContactForm />
    </div>
  )
}
