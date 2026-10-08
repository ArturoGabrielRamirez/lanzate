'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { Controller, type Resolver } from 'react-hook-form';

import { InputField, Form } from '@/features/global/components/form';
import { CATEGORY_OPTIONS } from '@/features/global/constants/contact-categories';
import { sendSupportReplyAction } from '@/features/landing/actions/send-support-reply.action';
import { supportReplySchema } from '@/features/landing/schemas/support-reply-form.schema';
import type { SupportReplyInput } from '@/features/landing/schemas/support-reply-form.schema';
import type { SupportReplyFormProps } from '@/features/landing/types/support-reply-form.types';
import { Field, FieldError, FieldLabel } from '@/features/shadcn/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select';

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
        className='dark:bg-input! bg-card/75'
      />
      <InputField
        name="recipientName"
        label="Nombre del destinatario (opcional)"
        placeholder="Juan Pérez"
        type="text"
        className='dark:bg-input! bg-card/75'
      />
      <Controller
        name="category"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="category">Categoría (opcional)</FieldLabel>
            <Select
              value={field.value ?? ''}
              onValueChange={field.onChange}
            >
              <SelectTrigger
                id="category"
                className='dark:bg-input! bg-card/75'
              >
                <SelectValue placeholder="Seleccionar categoría" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_OPTIONS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldState.invalid && fieldState.error?.message && (
              <FieldError errors={[{ message: fieldState.error.message }]} />
            )}
          </Field>
        )}
      />
      <InputField
        name="originalMessage"
        label="Mensaje original del usuario"
        placeholder="Pegá aquí el mensaje que recibiste del usuario..."
        as="textarea"
        rows={4}
        isRequired
        className='dark:bg-input! bg-card/75'
      />
      <InputField
        name="replyMessage"
        label="Tu respuesta"
        placeholder="Escribí tu respuesta aquí..."
        as="textarea"
        rows={6}
        isRequired
        className='dark:bg-input! bg-card/75'
      />
      <InputField
        name="agentName"
        label="Firmar como (opcional)"
        placeholder="El equipo de Lanzate"
        type="text"
        className='dark:bg-input! bg-card/75'
      />
    </Form>
  );
}
