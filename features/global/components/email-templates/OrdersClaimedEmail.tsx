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
} from '@react-email/components'
import * as React from 'react'

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants'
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
            <Section className="text-center mb-8">
              <Heading
                className="text-[28px] font-bold mb-2"
                style={{ color: BRAND_COLOR }}
              >
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">
                La plataforma para lanzar tu tienda
              </Text>
            </Section>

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
  )
}

export default OrdersClaimedEmail
