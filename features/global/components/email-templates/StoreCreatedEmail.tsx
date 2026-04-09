import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Img,
  Heading,
  Text,
  Hr,
  Tailwind,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { ROCKET_URL, BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import type { StoreCreatedEmailProps } from '@/features/global/types/email.types';


/**
 * StoreCreatedEmail template
 *
 * Sent after a user successfully creates their store.
 * Features the store name prominently and provides next-step guidance.
 */
export function StoreCreatedEmail({ email, storeName }: StoreCreatedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Tu tienda {storeName} ha sido creada</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <Section className="text-center mb-8">
              <div className="flex items-center justify-center gap-3 mb-2">
                <Img
                  src={ROCKET_URL}
                  width="32"
                  height="32"
                  alt="Lanzate"
                  className="inline-block"
                />
                <Heading
                  className="text-[28px] font-bold m-0 inline-block"
                  style={{ color: BRAND_COLOR }}
                >
                  Lanzate
                </Heading>
              </div>
              <Text className="text-gray-400 text-sm m-0">
                Tu tienda está lista
              </Text>
            </Section>

            {/* Store name highlight */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6 text-center"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1">Tu nueva tienda</Text>
              <Text
                className="text-2xl font-bold m-0"
                style={{ color: BRAND_COLOR }}
              >
                {storeName}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                ¡Felicitaciones, <span style={{ color: BRAND_COLOR }}>{email}</span>! Tu tienda{' '}
                <strong style={{ color: BRAND_COLOR }}>{storeName}</strong> fue creada
                exitosamente.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Ahora podés empezar a agregar productos, personalizar tu tienda y comenzar a
                recibir pedidos.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Accedé a tu panel de control desde{' '}
                <Link href={LANZATE_URL} className="text-[#e56c43] font-medium">
                  lanzate.app
                </Link>{' '}
                para gestionar todo desde un solo lugar.
              </Text>
            </Section>

            {/* Footer */}
            <Hr className="border-gray-700 my-6" />
            <Section className="text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Img src={ROCKET_URL} width="16" height="16" alt="" className="inline-block" />
                <Text className="text-xs text-gray-500 m-0 inline-block">
                  Lanzate ·{' '}
                  <Link href={LANZATE_URL} className="text-[#e56c43] no-underline font-medium">
                    lanzate.app
                  </Link>
                </Text>
              </div>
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

export default StoreCreatedEmail;
