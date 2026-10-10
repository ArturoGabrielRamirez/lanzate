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
import type { ChargebackNotificationEmailProps } from '@/features/global/types/email.types';

export function ChargebackNotificationEmail({
  email,
  storeName,
  orderNumber,
  amount,
  currency,
  orderId,
}: ChargebackNotificationEmailProps) {
  const formattedAmount = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount);

  const ordersUrl = `${APP_URL}/dashboard/orders/${orderId}`;

  return (
    <Html lang="es">
      <Head />
      <Preview>Contracargo recibido en tu tienda {storeName} — Orden #{orderNumber}</Preview>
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
                Alerta de contracargo
              </Text>
            </Section>

            {/* Alert box */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6"
              style={{ borderLeft: `4px solid #dc2626` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1 uppercase tracking-wider">
                ⚠️ Contracargo recibido
              </Text>
              <Text className="text-xl font-bold m-0 text-red-400">
                Orden #{orderNumber} · {formattedAmount}
              </Text>
              <Text className="text-sm text-gray-400 m-0 mt-1">
                Tienda: {storeName}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                Hola <span style={{ color: BRAND_COLOR }}>{email}</span>,
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                MercadoPago nos notificó que el comprador abrió un <strong>contracargo (chargeback)</strong> para
                la orden <strong>#{orderNumber}</strong> de tu tienda{' '}
                <strong style={{ color: BRAND_COLOR }}>{storeName}</strong>.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Un contracargo significa que el comprador disputó el cobro ante su banco o tarjeta.
                MercadoPago retiene el monto ({formattedAmount}) mientras investiga la disputa.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Te recomendamos revisar el detalle de la orden y contactar a MercadoPago si tenés
                comprobantes que acrediten la entrega.
              </Text>
            </Section>

            {/* CTA */}
            <Section className="text-center mb-6">
              <Link
                href={ordersUrl}
                className="inline-block px-6 py-3 rounded-lg font-semibold text-white text-sm no-underline"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Ver orden en el panel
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

export default ChargebackNotificationEmail;
