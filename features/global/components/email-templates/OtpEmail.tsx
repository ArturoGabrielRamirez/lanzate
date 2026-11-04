import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailCode } from '@/features/global/components/email-templates/EmailCode';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { OtpEmailProps } from '@/features/global/types/email.types';

/**
 * OtpEmail template
 *
 * Sent to the user when they trigger an OTP-confirmed operation
 * (e.g. account deletion confirmation for OAuth-only users).
 *
 * The 6-digit code is valid for 10 minutes and must be kept private.
 */
export function OtpEmail({ email, code }: OtpEmailProps) {
  return (
    <EmailLayout preview={`Tu código de verificación: ${code}`} subtitle="Código de verificación">

      {/* Body */}
      <Section className="mb-6">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">
          Tu código de verificación
        </Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          Recibimos una solicitud de verificación para la cuenta asociada a{' '}
          <span style={{ color: BRAND_COLOR }}>{email}</span>.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-6">
          Ingresá el siguiente código para confirmar la operación:
        </Text>

      <EmailCode code={code} />

        <Text className="text-gray-400 text-sm leading-relaxed mb-4">
          Este código es válido por <strong className="text-gray-300">10 minutos</strong>.
          No lo compartas con nadie.
        </Text>
        <Text className="text-gray-400 text-sm leading-relaxed">
          Si no solicitaste este código, ignorá este correo. Tu cuenta permanece segura.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default OtpEmail;
