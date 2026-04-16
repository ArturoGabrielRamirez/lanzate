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
import type { WelcomeEmailProps } from '@/features/global/types/email.types';


/**
 * WelcomeEmail template
 *
 * Sent after a user successfully creates an account.
 * Dark-themed branded email with Lanzate header and footer.
 */
export function WelcomeEmail({ email }: WelcomeEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Bienvenido a Lanzate</Preview>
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
                La plataforma para lanzar tu tienda
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Heading className="text-xl font-semibold text-gray-100 mb-4">
                ¡Bienvenido a Lanzate!
              </Heading>
              <Text className="text-gray-100 leading-relaxed mb-4">
                Tu cuenta ha sido creada con el correo{' '}
                <span style={{ color: BRAND_COLOR }}>{email}</span>.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Con Lanzate podés crear tu tienda online, gestionar productos, recibir pedidos y
                hacer crecer tu negocio — todo desde un solo lugar.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Empezá creando tu primera tienda desde el panel de control. ¡Estamos aquí para
                ayudarte en cada paso!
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

export default WelcomeEmail;
