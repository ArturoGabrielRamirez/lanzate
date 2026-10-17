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
} from '@react-email/components';
import * as React from 'react';

import { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
import { EmailHeader } from '@/features/global/components/email-templates/EmailHeader';
import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import type { DeletionCancelledEmailProps } from '@/features/global/types/email.types';

export function DeletionCancelledEmail({ email }: DeletionCancelledEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>La eliminación de tu cuenta fue cancelada</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            <EmailHeader subtitle="Tu cuenta está segura" />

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

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default DeletionCancelledEmail;
