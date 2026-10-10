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
  Button,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import type { MpNeedsReauthEmailProps } from '@/features/global/types/email.types';

export function MpNeedsReauthEmail({ email, storeName, settingsUrl }: MpNeedsReauthEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Tu conexión con MercadoPago expiró — {storeName} necesita ser reactivada</Preview>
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
                Acción requerida
              </Text>
            </Section>

            {/* Alert box */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6"
              style={{ borderLeft: '4px solid #ef4444' }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-3 uppercase tracking-wider">
                ⚠️ Conexión MP expirada
              </Text>
              <Text className="text-sm text-gray-400 m-0">Tienda</Text>
              <Text className="text-base font-bold m-0" style={{ color: BRAND_COLOR }}>
                {storeName}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                Hola <span style={{ color: BRAND_COLOR }}>{email}</span>,
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                La conexión de tu tienda <strong style={{ color: BRAND_COLOR }}>{storeName}</strong> con
                MercadoPago venció y no pudo renovarse automáticamente.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Mientras esté desconectada, los cobros con MercadoPago no estarán disponibles en tu tienda.
                Reconectá en menos de un minuto desde la configuración de pagos.
              </Text>
            </Section>

            {/* CTA */}
            <Section className="text-center mb-6">
              <Button
                href={settingsUrl}
                className="inline-block px-6 py-3 rounded-lg font-semibold text-white text-sm no-underline"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Reconectar MercadoPago
              </Button>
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

export default MpNeedsReauthEmail;
