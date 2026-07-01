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
import type { DeletionCancelledEmailProps } from '@/features/global/types/email.types';

export function DeletionCancelledEmail({ email }: DeletionCancelledEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>La eliminación de tu cuenta fue cancelada</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            <Section className="text-center mb-8">
              <Heading className="text-[28px] font-bold mb-2" style={{ color: BRAND_COLOR }}>
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">Tu cuenta está segura</Text>
            </Section>

            <Section className="mb-6">
              <Heading className="text-xl font-semibold text-gray-100 mb-4">
                Eliminación cancelada
              </Heading>
              <Text className="text-gray-100 leading-relaxed mb-4">
                La solicitud de eliminación para{' '}
                <span style={{ color: BRAND_COLOR }}>{email}</span> fue cancelada exitosamente.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Tu cuenta está activa y podés seguir usándola con normalidad. Todos tus datos,
                tiendas y configuraciones permanecen intactos.
              </Text>
              <Text className="text-gray-400 text-sm leading-relaxed">
                Si no realizaste esta cancelación, contactanos de inmediato.
              </Text>
            </Section>

            <Hr className="border-gray-700 my-6" />
            <Section className="text-center">
              <Text className="text-xs text-gray-500 m-0 mb-2">
                Lanzate ·{' '}
                <Link href={LANZATE_URL} className="text-[#e56c43] no-underline font-medium">
                  lanzate.app
                </Link>
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default DeletionCancelledEmail;
