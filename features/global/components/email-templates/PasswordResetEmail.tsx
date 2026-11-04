import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { PasswordResetEmailProps } from '@/features/global/types/email.types';


/**
 * PasswordResetEmail template
 *
 * Supplementary branded email sent alongside the Supabase reset link email.
 * Confirms the request was received and provides guidance.
 */
export function PasswordResetEmail({ email }: PasswordResetEmailProps) {
  return (
    <EmailLayout preview="Solicitud de cambio de contraseña" subtitle="Restablecimiento de contraseña">

      {/* Body */}
      <Section className="mb-6">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">
          Solicitud de cambio de contraseña
        </Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          Recibimos una solicitud para restablecer la contraseña de la cuenta asociada a{' '}
          <span style={{ color: BRAND_COLOR }}>{email}</span>.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          Te enviamos un correo separado con el enlace para crear tu nueva contraseña.
          Por favor revisá tu bandeja de entrada (y la carpeta de spam, por las dudas).
        </Text>
        <Text className="text-gray-400 text-sm leading-relaxed">
          Si no solicitaste este cambio, podés ignorar este correo. Tu contraseña actual
          permanece segura y sin modificaciones.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default PasswordResetEmail;
