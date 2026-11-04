import {
  Section,
  Heading,
  Text,
} from '@react-email/components'
import * as React from 'react'

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants'
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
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
    <EmailLayout preview="Tus pedidos fueron vinculados a tu cuenta" subtitle="La plataforma para lanzar tu tienda">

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
    </EmailLayout>
  )
}

export default OrdersClaimedEmail
