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
import type { BillingChargebackAlertEmailProps } from '@/features/global/types/email.types';

export function BillingChargebackAlertEmail({ chargebackId }: BillingChargebackAlertEmailProps) {
  const mpDashboardUrl = 'https://www.mercadopago.com.ar/money-in/chargebacks';

  return (
    <Html lang="es">
      <Head />
      <Preview>⚠️ Contracargo en facturación Lanzate — ID: {chargebackId}</Preview>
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
                Sistema de facturación
              </Text>
            </Section>

            {/* Alert box */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6"
              style={{ borderLeft: `4px solid #dc2626` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1 uppercase tracking-wider">
                ⚠️ Contracargo en facturación
              </Text>
              <Text className="text-sm text-gray-300 m-0 mt-2">
                ID del contracargo:
              </Text>
              <Text className="text-lg font-mono font-bold text-red-400 m-0">
                {chargebackId}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-300 leading-relaxed mb-4">
                MercadoPago reportó un contracargo en la cuenta de <strong>facturación de Lanzate</strong>{' '}
                (suscripciones de usuarios). Esto significa que un cliente disputó un cobro de suscripción
                ante su banco o tarjeta.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Revisá el detalle en el panel de MercadoPago para identificar al cliente afectado
                y gestionar la disputa.
              </Text>
            </Section>

            {/* CTA */}
            <Section className="text-center mb-6">
              <Link
                href={mpDashboardUrl}
                className="inline-block px-6 py-3 rounded-lg font-semibold text-white text-sm no-underline"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Ver contracargos en MercadoPago
              </Link>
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

export default BillingChargebackAlertEmail;
