import { notFound } from 'next/navigation';
import { CheckCheck, Headset, Lightbulb, MessageSquareQuote } from 'lucide-react';

import { requireAuth } from '@/features/auth/utils';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { GlowOrbs } from '@/features/landing/components/glow-orbs';
import { LANZATE_AGENTS } from '@/features/layout/constants/lanzate-agents';
import { SupportReplyForm } from '@/features/landing/components/support-reply-form';
import type { SupportReplyInput } from '@/features/landing/actions/send-support-reply.action';

interface ReplyPageProps {
  searchParams: Promise<{ data?: string }>;
}

const STEPS = [
  { icon: MessageSquareQuote, label: 'Revisá el mensaje original', desc: 'Entendé bien la consulta antes de responder.' },
  { icon: CheckCheck, label: 'Redactá una respuesta clara', desc: 'Sé directo y amable. Evitá tecnicismos innecesarios.' },
  { icon: Lightbulb, label: 'Firmá con tu nombre', desc: 'Usá "El equipo de Lanzate" o tu nombre real.' },
];

/**
 * Reply Page
 *
 * Internal page for Lanzate support agents to send branded reply emails to users.
 * Restricted to the LANZATE_AGENTS whitelist — any other authenticated user gets 404.
 * Reads `searchParams.data` (a base64url-encoded JSON blob) from the
 * "Responder con template" link in the contact notification email and
 * pre-fills the SupportReplyForm with the decoded contact data.
 */
export default async function ReplyPage({ searchParams }: ReplyPageProps) {
  const { dbUser } = await requireAuth();
  if (!LANZATE_AGENTS.includes(dbUser.email)) notFound();

  const { data: dataParam } = await searchParams;

  let defaultValues: Partial<SupportReplyInput> = {};

  if (dataParam) {
    try {
      const decoded = JSON.parse(Buffer.from(dataParam, 'base64url').toString());
      defaultValues = {
        recipientEmail: decoded.email ?? '',
        recipientName: decoded.name ?? '',
        category: decoded.category ?? '',
        originalMessage: decoded.message ?? '',
      };
    } catch {
      // Malformed data param — fall back to empty defaults
    }
  }

  return (
    <div className="flex justify-center">
      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-8 items-start">

      {/* Left — Reply Form */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Headset className="h-5 w-5 text-primary" />
            <Title className="border-none mb-0 pb-0">Panel de soporte</Title>
          </div>
          <Typography variant="muted" className="text-sm">
            {dataParam
              ? 'Formulario pre-llenado desde el email de notificación.'
              : 'Completá los datos del usuario y redactá tu respuesta.'}
          </Typography>
        </div>

        <SupportReplyForm defaultValues={defaultValues} />
      </div>

      {/* Right — Agent guide panel */}
      <BaseSurface
        grainy
        className="hidden md:flex flex-col gap-6 min-h-80 p-8 bg-card/10 backdrop-blur-2xl relative w-full dark:shadow-2xl shadow-xl"
      >
        <GlowOrbs />

        <div className="relative z-10 flex flex-col gap-2">
          <Title size="sm" className="border-none mb-0 pb-0 text-primary">Guía rápida</Title>
          <Typography variant="muted" className="text-xs">
            Seguí estos pasos para dar la mejor respuesta.
          </Typography>
        </div>

        <div className="relative z-10 flex flex-col gap-5">
          {STEPS.map(({ icon: Icon, label, desc }, i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="flex items-center justify-center h-7 w-7 rounded-full bg-primary/10 shrink-0 mt-0.5">
                <Icon className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="flex flex-col gap-0.5">
                <Text size="sm" className="font-semibold text-foreground">{label}</Text>
                <Text size="xs" className="text-muted-foreground">{desc}</Text>
              </div>
            </div>
          ))}
        </div>

        <div className="relative z-10 mt-auto pt-4 border-t border-border/40">
          <Text size="xs" className="text-muted-foreground">
            El email se envía con el diseño de Lanzate y el logo del cohete.
          </Text>
        </div>
      </BaseSurface>

      </div>
    </div>
  );
}
