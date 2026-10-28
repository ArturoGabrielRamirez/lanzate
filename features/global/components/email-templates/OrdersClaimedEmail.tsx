import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Heading,
  Text,
  Tailwind,
} from '@react-email/components'
import * as React from 'react'

import { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
import { EmailHeader } from '@/features/global/components/email-templates/EmailHeader';
import { BRAND_COLOR } from '@/features/global/components/email-templates/constants'
import type { OrdersClaimedEmailProps } from '@/features/global/types/email.types'

/**
 * OrdersClaimedEmail template
 *
 * Sent after a user claims their anonymous orders by linking them to a
 * newly created account. Confirms the number of orders that were associated.
 *
 * Dark-themed branded email — follows the same structure as WelcomeEmail.
 */

export function OrdersClaimedEmail({ email, orderCount }: OrdersClaimedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Tus pedidos fueron vinculados a tu cuenta</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <EmailHeader subtitle="La plataforma para lanzar tu tienda" />

            {/* Body */}
            <Section className="mb-6">
              <Heading className="text-xl font-semibold text-gray-100 mb-4">
                ¡Tus pedidos fueron vinculados!
              </Heading>
              <Text className="text-gray-100 leading-relaxed mb-4">
                Vinculamos{' '}
                <span style={{ color: BRAND_COLOR }}>
                  {orderCount} {orderCount === 1 ? 'pedido anterior' : 'pedidos anteriores'}
                </span>{' '}
                a tu cuenta{' '}
                <span style={{ color: BRAND_COLOR }}>{email}</span>.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Ahora podés ver todo tu historial de compras desde la tienda en que realizaste
                tus pedidos, ingresando con tu cuenta.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Si tenés alguna pregunta, podés contactarte directamente con la tienda donde
                realizaste tus compras.
              </Text>
            </Section>

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

export default OrdersClaimedEmail
