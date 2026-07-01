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
import type { DeletionRequestedEmailProps } from '@/features/global/types/email.types';

export function DeletionRequestedEmail({ email, scheduledDate, gracePeriodDays }: DeletionRequestedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Tu cuenta está programada para eliminación el {scheduledDate}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            <Section className="text-center mb-8">
              <Heading className="text-[28px] font-bold mb-2" style={{ color: BRAND_COLOR }}>
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">Aviso de eliminación de cuenta</Text>
            </Section>

            <Section className="mb-6">
              <Heading className="text-xl font-semibold text-gray-100 mb-4">
                Solicitud de eliminación recibida
              </Heading>
              <Text className="text-gray-100 leading-relaxed mb-4">
                Recibimos una solicitud para eliminar la cuenta asociada a{' '}
                <span style={{ color: BRAND_COLOR }}>{email}</span>.
              </Text>
              <Text className="text-gray-300 leading-relaxed mb-4">
                Tu cuenta será eliminada permanentemente el{' '}
                <strong className="text-gray-100">{scheduledDate}</strong> (en{' '}
                {gracePeriodDays} días). Durante este período podés cancelar la eliminación
                desde la Zona de Peligro en tu perfil.
              </Text>
              <Text className="text-gray-400 text-sm leading-relaxed">
                Si no hiciste esta solicitud, ingresá a tu cuenta y cancelá la eliminación
                de inmediato.
              </Text>
            </Section>

            <Section className="text-center mb-6">
              <Link
                href={`${LANZATE_URL}/profile/danger`}
                className="inline-block px-6 py-3 rounded-lg font-semibold text-white no-underline"
                style={{ backgroundColor: '#dc2626' }}
              >
                Cancelar eliminación
              </Link>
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

export default DeletionRequestedEmail;
