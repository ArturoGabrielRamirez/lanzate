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
  Button,
} from '@react-email/components';
import * as React from 'react';

import { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
import { EmailHeader } from '@/features/global/components/email-templates/EmailHeader';
import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import type { StoreEmployeeLeftEmailProps } from '@/features/global/types/email.types';

export function StoreEmployeeLeftEmail({
  leaverName,
  storeName,
  storeUrl,
}: StoreEmployeeLeftEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>
        {leaverName} renunció al equipo de {storeName}
      </Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            <EmailHeader subtitle="Un miembro del equipo se fue" />

            <Section className="mb-6">
              <Heading className="text-xl font-semibold text-gray-100 mb-4">
                Cambio en tu equipo
              </Heading>
              <Text className="text-gray-100 leading-relaxed mb-4">
                <span style={{ color: BRAND_COLOR }}>{leaverName}</span> renunció
                voluntariamente al equipo de{' '}
                <span style={{ color: BRAND_COLOR }}>{storeName}</span>.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Su acceso fue revocado de forma inmediata. Podés invitar a alguien más desde
                el panel de empleados si necesitás reemplazarlo.
              </Text>
            </Section>

            <Section className="text-center mb-6">
              <Button
                href={storeUrl}
                style={{
                  backgroundColor: BRAND_COLOR,
                  color: '#ffffff',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  fontWeight: 'bold',
                  fontSize: '16px',
                  textDecoration: 'none',
                  display: 'inline-block',
                }}
              >
                Ver panel de empleados
              </Button>
            </Section>

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default StoreEmployeeLeftEmail;
