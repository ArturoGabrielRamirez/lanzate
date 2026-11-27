'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { type Resolver } from 'react-hook-form';

import { InputField, Form, SelectField } from '@/features/global/components/form';
import { CATEGORY_OPTIONS } from '@/features/global/constants/contact-categories';
import { sendSupportReplyAction } from '@/features/landing/actions/send-support-reply.action';
import { supportReplySchema } from '@/features/landing/schemas/support-reply-form.schema';
import type { SupportReplyInput } from '@/features/landing/schemas/support-reply-form.schema';
import type { SupportReplyFormProps } from '@/features/landing/types/support-reply-form.types';

/**
 * SupportReplyForm
 *
 * Internal agent form for sending branded reply emails to users.
 * Can be pre-filled via defaultValues decoded from the contact notification email link.
 * Labels are hardcoded in Spanish as this is an internal tool.
 */
export function SupportReplyForm({ defaultValues }: SupportReplyFormProps) {
  return (
    <Form<SupportReplyInput>
      resolver={yupResolver(supportReplySchema) as Resolver<SupportReplyInput>}
      formAction={sendSupportReplyAction}
      successMessage="Respuesta enviada correctamente"
      loadingMessage="Enviando respuesta..."
      contentButton="Enviar respuesta con template"
      defaultValues={defaultValues}
      resetOnSuccess
    >
      <InputField
        name="recipientEmail"
        label="Correo electrónico del destinatario"
        placeholder="usuario@ejemplo.com"
        type="email"
        inputMode="email"
        isRequired
        variant="surface"
      />
      <InputField
        name="recipientName"
        label="Nombre del destinatario (opcional)"
        placeholder="Juan Pérez"
        type="text"
        variant="surface"
      />
      <SelectField
        name="category"
        label="Categoría (opcional)"
        placeholder="Seleccionar categoría"
        options={CATEGORY_OPTIONS}
        variant="surface"
      />
      <InputField
        name="originalMessage"
        label="Mensaje original del usuario"
        placeholder="Pegá aquí el mensaje que recibiste del usuario..."
        as="textarea"
        rows={4}
        isRequired
        variant="surface"
      />
      <InputField
        name="replyMessage"
        label="Tu respuesta"
        placeholder="Escribí tu respuesta aquí..."
        as="textarea"
        rows={6}
        isRequired
        variant="surface"
      />
      <InputField
        name="agentName"
        label="Firmar como (opcional)"
        placeholder="El equipo de Lanzate"
        type="text"
        variant="surface"
      />
    </Form>
  );
}
