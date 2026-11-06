import { Html, Head, Preview, Body, Container, Section, Heading, Text, Tailwind, Link } from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
import { EmailHeader } from '@/features/global/components/email-templates/EmailHeader';
import type { OrderExpiredEmailProps } from '@/features/global/types/email.types';

/**
 * To the buyer: their online order expired without payment and its products
 * went back on sale (block 3). The first order email a buyer gets.
 */
export function OrderExpiredEmail({ customerName, storeName, orderNumber, orderUrl }: OrderExpiredEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Tu pedido #{orderNumber} de {storeName} venció sin pago</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            <EmailHeader subtitle={storeName} />

            <Section className="mb-6">
              <Heading as="h2" className="text-xl font-bold text-gray-100 m-0 mb-4">
                Tu pedido #{orderNumber} venció
              </Heading>
              <Text className="text-gray-300 leading-relaxed mb-4">
                {customerName ? `Hola ${customerName}, no` : 'No'} recibimos el pago de tu pedido en{' '}
                <strong style={{ color: BRAND_COLOR }}>{storeName}</strong> a tiempo, así que lo cancelamos y los
                productos volvieron a estar a la venta.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Si todavía los querés, podés hacer un pedido nuevo en la tienda. Si ya pagaste, escribile a la
                tienda con el número de pedido.
              </Text>
            </Section>

            <Section className="text-center mb-6">
              <Link
                href={orderUrl}
                className="inline-block px-6 py-3 rounded-lg font-semibold text-white text-sm no-underline"
                style={{ backgroundColor: BRAND_COLOR }}
              >
                Ver el pedido
              </Link>
            </Section>

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default OrderExpiredEmail;
