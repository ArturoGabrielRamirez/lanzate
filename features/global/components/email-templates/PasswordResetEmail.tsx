import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Img,
  Heading,
  Text,
  Hr,
  Tailwind,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { ROCKET_URL, BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import type { PasswordResetEmailProps } from '@/features/global/types/email.types';


/**
 * PasswordResetEmail template
 *
 * Supplementary branded email sent alongside the Supabase reset link email.
 * Confirms the request was received and provides guidance.
 */
export function PasswordResetEmail({ email }: PasswordResetEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Solicitud de cambio de contraseña</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <Section className="text-center mb-8">
              <div className="flex items-center justify-center gap-3 mb-2">
                <Img
                  src={ROCKET_URL}
                  width="32"
                  height="32"
                  alt="Lanzate"
                  className="inline-block"
                />
                <Heading
                  className="text-[28px] font-bold m-0 inline-block"
                  style={{ color: BRAND_COLOR }}
                >
                  Lanzate
                </Heading>
              </div>
              <Text className="text-gray-400 text-sm m-0">
                Restablecimiento de contraseña
              </Text>
            </Section>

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

            {/* Footer */}
            <Hr className="border-gray-700 my-6" />
            <Section className="text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Img src={ROCKET_URL} width="16" height="16" alt="" className="inline-block" />
                <Text className="text-xs text-gray-500 m-0 inline-block">
                  Lanzate ·{' '}
                  <Link href={LANZATE_URL} className="text-[#e56c43] no-underline font-medium">
                    lanzate.app
                  </Link>
                </Text>
              </div>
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

export default PasswordResetEmail;
