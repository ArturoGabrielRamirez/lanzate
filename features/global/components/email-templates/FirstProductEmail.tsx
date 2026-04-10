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
import type { FirstProductEmailProps } from '@/features/global/types/email.types';


/**
 * FirstProductEmail template
 *
 * Sent when a user creates their very first product.
 * Celebrates the milestone and encourages them to continue building their catalog.
 */
export function FirstProductEmail({ email, productName }: FirstProductEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Tu primer producto ha sido creado</Preview>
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
                ¡Primer producto creado!
              </Text>
            </Section>

            {/* Product name highlight */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6 text-center"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1">Tu primer producto</Text>
              <Text
                className="text-2xl font-bold m-0"
                style={{ color: BRAND_COLOR }}
              >
                {productName}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                ¡Felicitaciones, <span style={{ color: BRAND_COLOR }}>{email}</span>! Acabás de
                crear tu primer producto:{' '}
                <strong style={{ color: BRAND_COLOR }}>{productName}</strong>.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Este es un gran paso. Tu catálogo está tomando forma. Seguí agregando más
                productos para que tus clientes tengan más opciones para elegir.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Accedé a tu panel desde{' '}
                <Link href={LANZATE_URL} className="text-[#e56c43] font-medium">
                  lanzate.app
                </Link>{' '}
                para gestionar tu inventario y publicar más productos.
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

export default FirstProductEmail;
