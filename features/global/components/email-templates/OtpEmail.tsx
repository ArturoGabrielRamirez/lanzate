import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Heading,
  Text,
  Hr,
  Tailwind,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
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
    <Html lang="es">
      <Head />
      <Preview>Tu código de verificación: {code}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <Section className="text-center mb-8">
              <Heading
                className="text-[28px] font-bold mb-2"
                style={{ color: BRAND_COLOR }}
              >
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">
                Código de verificación
              </Text>
            </Section>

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

              {/* OTP Code display */}
              <Section className="text-center mb-6">
                <Text
                  className="text-5xl font-bold tracking-widest m-0"
                  style={{ color: BRAND_COLOR, letterSpacing: '0.3em' }}
                >
                  {code}
                </Text>
              </Section>

              <Text className="text-gray-400 text-sm leading-relaxed mb-4">
                Este código es válido por <strong className="text-gray-300">10 minutos</strong>.
                No lo compartas con nadie.
              </Text>
              <Text className="text-gray-400 text-sm leading-relaxed">
                Si no solicitaste este código, ignorá este correo. Tu cuenta permanece segura.
              </Text>
            </Section>

            {/* Footer */}
            <Hr className="border-gray-700 my-6" />
            <Section className="text-center">
              <Text className="text-xs text-gray-500 m-0 mb-2">
                Lanzate ·{' '}
                <Link href={LANZATE_URL} className="text-[#e56c43] no-underline font-medium">
                  lanzate.app
                </Link>
              </Text>
              <Text className="text-xs text-gray-600 m-0">
                {new Date().toLocaleDateString('es-ES', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default OtpEmail;
