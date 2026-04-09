import { notFound } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { LANZATE_AGENTS } from '@/features/layout/constants/lanzate-agents';
import { SupportReplyForm } from '@/features/landing/components/support-reply-form';
import type { SupportReplyInput } from '@/features/landing/actions/send-support-reply.action';

interface ReplyPageProps {
  searchParams: Promise<{ data?: string }>;
}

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
    <div className="max-w-2xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground mb-1">
          Responder mensaje de soporte
        </h1>
        <p className="text-muted-foreground text-sm">
          {dataParam
            ? 'Formulario pre-llenado desde el email de notificación.'
            : 'Completá los datos del usuario y redactá tu respuesta.'}
        </p>
      </div>
      <SupportReplyForm defaultValues={defaultValues} />
    </div>
  );
}
