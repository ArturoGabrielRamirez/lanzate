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
import type { NewSubscriptionAlertEmailProps } from '@/features/global/types/email.types';

export function NewSubscriptionAlertEmail({
  userEmail,
  planName,
  nextBillingDate,
}: NewSubscriptionAlertEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Nueva suscripción: {userEmail} activó {planName}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <Section className="text-center mb-8">
              <Heading
                className="text-[28px] font-bold mb-2"
                style={{ color: BRAND_COLOR }}
              >
                Lanzate — Alerta Interna
              </Heading>
              <Text className="text-gray-400 text-sm m-0">
                Nueva suscripción
              </Text>
            </Section>

            {/* Info box */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-3 uppercase tracking-wider">
                🎉 Nueva suscripción activada
              </Text>
              <Text className="text-sm text-gray-400 m-0">Usuario</Text>
              <Text className="text-base font-mono font-bold m-0 mb-3" style={{ color: BRAND_COLOR }}>
                {userEmail}
              </Text>
              <Text className="text-sm text-gray-400 m-0">Plan</Text>
              <Text className="text-base font-bold m-0 mb-3" style={{ color: BRAND_COLOR }}>
                Lanzate {planName}
              </Text>
              {nextBillingDate && (
                <>
                  <Text className="text-sm text-gray-400 m-0">Próximo cobro</Text>
                  <Text className="text-base m-0 text-gray-200">{nextBillingDate}</Text>
                </>
              )}
            </Section>

            {/* Footer */}
            <Hr className="border-gray-700 my-6" />
            <Section className="text-center">
              <Text className="text-xs text-gray-500 m-0 mb-2">
                Lanzate — Alerta interna automática ·{' '}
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

export default NewSubscriptionAlertEmail;
