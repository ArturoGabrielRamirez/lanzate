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

import { BRAND_COLOR, LANZATE_URL, APP_URL } from '@/features/global/components/email-templates/constants';
import type { SubscriptionActivatedEmailProps } from '@/features/global/types/email.types';

export function SubscriptionActivatedEmail({
  email,
  planName,
  nextBillingDate,
}: SubscriptionActivatedEmailProps) {
  const dashboardUrl = `${APP_URL}/dashboard`;

  return (
    <Html lang="es">
      <Head />
      <Preview>¡Tu plan {planName} está activo en Lanzate!</Preview>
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
                Suscripción activada
              </Text>
            </Section>

            {/* Plan highlight */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6 text-center"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1 uppercase tracking-wider">
                Plan activo
              </Text>
              <Text
                className="text-2xl font-bold m-0"
                style={{ color: BRAND_COLOR }}
              >
                Lanzate {planName}
              </Text>
              {nextBillingDate && (
                <Text className="text-sm text-gray-400 m-0 mt-2">
                  Próximo cobro: {nextBillingDate}
                </Text>
              )}
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                ¡Gracias, <span style={{ color: BRAND_COLOR }}>{email}</span>!
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Tu plan <strong style={{ color: BRAND_COLOR }}>Lanzate {planName}</strong> ya
                está activo. Ahora tenés acceso a todas las funcionalidades incluidas en tu plan.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Podés gestionar tu suscripción desde el panel de control en cualquier momento.
              </Text>
            </Section>

            {/* CTA */}
            <Section className="text-center mb-6">
              <Link
                href={dashboardUrl}
                className="inline-block px-6 py-3 rounded-lg font-semibold text-white text-sm no-underline"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Ir al panel de control
              </Link>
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
                {new Date().toLocaleDateString('es-AR', {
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

export default SubscriptionActivatedEmail;
