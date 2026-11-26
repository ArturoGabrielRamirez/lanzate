import { Column, Row, Section, Text } from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, EMAIL_COLORS } from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailInfoBlock } from '@/features/global/components/email-templates/EmailInfoBlock';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { OrderConfirmationEmailProps, OrderConfirmationPayment } from '@/features/global/types/email.types';

function PaymentSection({ payment }: { payment: OrderConfirmationPayment }) {
  if (payment.kind === 'PAID') {
    return (
      <Section className="mb-4">
        <Text className="text-gray-100 leading-relaxed">El pago ya está acreditado. Solo falta que la tienda prepare tu pedido.</Text>
      </Section>
    );
  }

  const deadlineText = (deadline: string | null) =>
    deadline ? ` Tenemos tu pedido reservado hasta el ${deadline}: si no se paga antes, se cancela y los productos vuelven a estar a la venta.` : '';

  if (payment.kind === 'MERCADOPAGO') {
    return (
      <Section className="mb-4">
        <Text className="text-gray-100 leading-relaxed">
          <strong style={{ color: BRAND_COLOR }}>Todavía falta el pago ({payment.amount}).</strong> Podés pagarlo con Mercado Pago desde la
          página de tu pedido.{deadlineText(payment.deadline)}
        </Text>
      </Section>
    );
  }

  if (payment.kind === 'TRANSFER') {
    return (
      <Section className="mb-4">
        <Text className="text-gray-100 leading-relaxed">
          <strong style={{ color: BRAND_COLOR }}>Todavía falta el pago ({payment.amount}).</strong> Hacé una transferencia a esta cuenta y la
          tienda confirma el pago.{deadlineText(payment.deadline)}
        </Text>
        <EmailInfoBlock rows={payment.rows} />
      </Section>
    );
  }

  return (
    <Section className="mb-4">
      <Text className="text-gray-100 leading-relaxed">
        <strong style={{ color: BRAND_COLOR }}>Pagás {payment.amount} cuando retirés o recibas tu pedido.</strong>
      </Text>
    </Section>
  );
}

/**
 * To the buyer, once, when an online order is created (guest or signed in): what
 * they bought, how it stands on payment and how to come back to it. It is the
 * only way a guest can find the order again, so the tracking link is the main
 * button. Same data as the tracking page; the content arrives already formatted.
 */
export function OrderConfirmationEmail({
  customerName,
  storeName,
  orderNumber,
  items,
  totals,
  payment,
  fulfillmentNote,
  digitalNote,
  contactPhone,
  orderUrl,
  withdrawalUrl,
}: OrderConfirmationEmailProps) {
  return (
    <EmailLayout preview={`Recibimos tu pedido #${orderNumber} en ${storeName}`} subtitle={storeName}>
      <Section className="mb-4">
        <Text className="text-gray-100 leading-relaxed mb-2">
          {customerName ? `Hola ${customerName}, ` : ''}
          recibimos tu pedido <strong style={{ color: BRAND_COLOR }}>#{orderNumber}</strong> en {storeName}.
        </Text>
      </Section>

      <Section className="mb-4">
        {items.map((item) => (
          <Row key={item.label} style={{ marginBottom: '6px' }}>
            <Column>
              <Text className="text-gray-100 text-sm" style={{ margin: 0 }}>
                {item.label}
              </Text>
            </Column>
            <Column align="right">
              <Text className="text-gray-100 text-sm font-semibold" style={{ margin: 0, textAlign: 'right' }}>
                {item.amount}
              </Text>
            </Column>
          </Row>
        ))}
      </Section>
      <EmailInfoBlock rows={totals} />

      <PaymentSection payment={payment} />

      {(fulfillmentNote || digitalNote) && (
        <Section className="mb-4">
          {fulfillmentNote && <Text className="text-gray-100 leading-relaxed">{fulfillmentNote}</Text>}
          {digitalNote && <Text className="text-gray-300 leading-relaxed text-sm">{digitalNote}</Text>}
        </Section>
      )}

      <Section className="mb-4">
        <EmailButton href={orderUrl}>Ver mi pedido</EmailButton>
      </Section>

      <Section className="mb-2">
        <Text className="text-gray-300 leading-relaxed text-sm">
          Guardá este mail: con el botón podés volver a ver tu pedido cuando quieras.
          {contactPhone ? ` Si tenés dudas, escribile a la tienda al ${contactPhone}.` : ''}
        </Text>
        <Text className="text-sm leading-relaxed" style={{ color: EMAIL_COLORS.muted, margin: '8px 0 0' }}>
          ¿Te arrepentiste de la compra? Tenés 10 días desde que la recibís.{' '}
          <a href={withdrawalUrl} style={{ color: BRAND_COLOR }}>
            Pedí el arrepentimiento acá
          </a>
          .
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default OrderConfirmationEmail;
