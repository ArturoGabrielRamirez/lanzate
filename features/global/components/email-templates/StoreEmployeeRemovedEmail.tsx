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
import type { StoreEmployeeRemovedEmailProps } from '@/features/global/types/email.types';

export function StoreEmployeeRemovedEmail({
  employeeName,
  storeName,
  removerName,
}: StoreEmployeeRemovedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Ya no sos parte del equipo de {storeName}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            <EmailHeader subtitle="Acceso revocado" />

            <Section className="mb-6">
              <Heading className="text-xl font-semibold text-gray-100 mb-4">
                Hola, {employeeName}
              </Heading>
              <Text className="text-gray-100 leading-relaxed mb-4">
                Te informamos que{' '}
                <span style={{ color: BRAND_COLOR }}>{removerName}</span> te dio de baja del
                equipo de <span style={{ color: BRAND_COLOR }}>{storeName}</span>.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Tu acceso a la tienda fue revocado de forma inmediata. Los datos en los que
                trabajaste se conservan, pero ya no podés ver ni modificar nada.
              </Text>
              <Text className="text-gray-400 leading-relaxed text-sm">
                Si creés que esto fue un error, contactate directamente con el propietario de
                la tienda.
              </Text>
            </Section>

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default StoreEmployeeRemovedEmail;
