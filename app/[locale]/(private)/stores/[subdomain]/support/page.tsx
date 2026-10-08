import { Clock, Headset, Mail } from 'lucide-react'
import Image from 'next/image'
import { getTranslations } from 'next-intl/server'

import { BaseSurface } from '@/features/global/components/base-surface/base-surface'
import { Text } from '@/features/global/components/typography/text/text'
import { Title } from '@/features/global/components/typography/title/title'
import { Typography } from '@/features/global/components/typography/typography/typography'
import ContactImage from '@/features/landing/assets/contact-section.svg'
import { ContactForm } from '@/features/landing/components/contact-form'
import { GlowOrbs } from '@/features/landing/components/glow-orbs'

import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.sidebar')
  return { title: t('support') }
}

export default async function StoreSupportPage() {
  const t = await getTranslations('store.sidebar')

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr] gap-8 items-start">

      {/* Left — Contact Form */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Headset className="h-5 w-5 text-primary" />
            <Title className="border-none mb-0 pb-0">{t('support')}</Title>
          </div>
          <Typography variant="muted" className="text-sm">
            ¿Tenés alguna consulta o problema? Escribinos y te respondemos a la brevedad.
          </Typography>
        </div>

        <ContactForm />
      </div>

      {/* Right — Info panel (hidden below xl) */}
      <BaseSurface
        grainy
        className="hidden xl:flex h-full min-h-96 p-10 bg-card/10 backdrop-blur-2xl relative w-full dark:shadow-2xl shadow-xl flex-col justify-between"
      >
        <GlowOrbs />

        {/* Illustration — anchored bottom-right, does not overlap left content */}
        <figure aria-hidden="true" className="absolute bottom-4 right-4 mask-intersect opacity-20 pointer-events-none">
          <Image
            src={ContactImage}
            alt=""
            className="drop-shadow-md h-auto max-h-72 w-auto object-bottom"
            priority
          />
        </figure>

        {/* Info items */}
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-primary/10 shrink-0">
              <Clock className="h-4 w-4 text-primary" />
            </div>
            <div>
              <Text size="sm" className="font-semibold text-foreground">Tiempo de respuesta</Text>
              <Text size="xs" className="text-muted-foreground">Respondemos en menos de 24 horas hábiles.</Text>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-primary/10 shrink-0">
              <Mail className="h-4 w-4 text-primary" />
            </div>
            <div>
              <Text size="sm" className="font-semibold text-foreground">Contacto directo</Text>
              <Text size="xs" className="text-muted-foreground">También podés escribirnos a soporte@mail.lanzate.app</Text>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-primary/10 shrink-0">
              <Headset className="h-4 w-4 text-primary" />
            </div>
            <div>
              <Text size="sm" className="font-semibold text-foreground">Soporte personalizado</Text>
              <Text size="xs" className="text-muted-foreground">Te asignamos un agente para seguir tu caso.</Text>
            </div>
          </div>
        </div>

        {/* Overlay text bottom */}
        <div className="relative z-10 mt-auto pt-8">
          <Title size="lg" className="border-none mb-0 pb-0 text-primary">¿En qué podemos ayudarte?</Title>
          <Typography variant="large" className="opacity-50">
            Estamos para acompañarte en cada paso.
          </Typography>
        </div>
      </BaseSurface>

    </div>
  )
}
