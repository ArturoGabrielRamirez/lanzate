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
import type { StoreClosedEmailProps } from '@/features/global/types/email.types';

/**
 * StoreClosedEmail template
 *
 * Sent after the owner manually closes a store (delete-store.action.ts),
 * so there's a written record even if the client-side toast gets lost
 * (refresh, closed tab, flaky connection right after submit — see
 * docs/store-delete.md #59). Not sent for the forced close of an abandoned
 * account's stores — by then the owner's real email is already gone,
 * overwritten by the account-deletion anonymization step.
 */
export function StoreClosedEmail({ email, storeName }: StoreClosedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Tu tienda {storeName} fue cerrada</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <Section className="text-center mb-8">
              <Heading className="text-[28px] font-bold mb-2" style={{ color: BRAND_COLOR }}>
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">Tienda cerrada</Text>
            </Section>

            {/* Store name highlight */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6 text-center"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1">Tienda cerrada</Text>
              <Text className="text-2xl font-bold m-0" style={{ color: BRAND_COLOR }}>
                {storeName}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                Confirmamos que <span style={{ color: BRAND_COLOR }}>{email}</span> cerró la
                tienda <strong style={{ color: BRAND_COLOR }}>{storeName}</strong> desde el
                panel de Lanzate.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Esto detuvo de inmediato la toma de nuevos pedidos, ocultó la tienda de tus
                clientes, despidió a todos los empleados activos y canceló las invitaciones
                pendientes. Es una acción permanente — no existe una forma de reabrir la
                tienda después.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Tus productos, pedidos, pagos e inventario se conservan por motivos legales y
                de facturación — no se eliminan.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Si tenías reclamos a proveedores o ajustes de stock pendientes de aprobar, ya
                no vas a poder resolverlos — la tienda cerrada deja de ser accesible para
                cualquier gestión, incluida esa.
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
  );
}

export default StoreClosedEmail;
