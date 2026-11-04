import {
  Section,
  Text,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, APP_URL } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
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
    <EmailLayout preview={`Contracargo recibido en tu tienda ${storeName} — Orden #${orderNumber}`} subtitle="Alerta de contracargo">

      {/* Alert box */}
      <Section
        className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6"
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
          className="inline-block px-6 py-3 rounded-sm font-semibold text-white text-sm no-underline"
          style={{ backgroundColor: BRAND_COLOR }}
        >
          Ver orden en el panel
        </Link>
      </Section>
    </EmailLayout>
  );
}

export default ChargebackNotificationEmail;
