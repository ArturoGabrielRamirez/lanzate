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
            <Section className="text-center mb-8">
              <Heading className="text-[28px] font-bold mb-2" style={{ color: BRAND_COLOR }}>
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">Acceso revocado</Text>
            </Section>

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

export default StoreEmployeeRemovedEmail;
