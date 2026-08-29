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
  Button,
} from '@react-email/components';
import * as React from 'react';

import {
  BRAND_COLOR,
  LANZATE_URL,
} from '@/features/global/components/email-templates/constants';

interface StoreInvitationAcceptedEmailProps {
  storeName: string;
  accepterName: string;
  role: 'MANAGER' | 'EMPLOYEE';
  storeUrl: string;
}

const ROLE_LABELS: Record<'MANAGER' | 'EMPLOYEE', string> = {
  MANAGER: 'Encargado (Manager)',
  EMPLOYEE: 'Empleado',
};

/**
 * StoreInvitationAcceptedEmail template
 *
 * Sent to the store owner when an invited person accepts the invitation.
 */
export function StoreInvitationAcceptedEmail({
  storeName,
  accepterName,
  role,
  storeUrl,
}: StoreInvitationAcceptedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>
        {accepterName} aceptó tu invitación para {storeName}
      </Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            <Section className="text-center mb-8">
              <Heading
                className="text-[28px] font-bold mb-2"
                style={{ color: BRAND_COLOR }}
              >
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">
                La plataforma para lanzar tu tienda
              </Text>
            </Section>

            <Section className="mb-6">
              <Heading className="text-xl font-semibold text-gray-100 mb-4">
                Nuevo miembro en tu equipo
              </Heading>
              <Text className="text-gray-100 leading-relaxed mb-4">
                <span style={{ color: BRAND_COLOR }}>{accepterName}</span> aceptó tu
                invitación y se unió a la tienda{' '}
                <span style={{ color: BRAND_COLOR }}>{storeName}</span>.
              </Text>
              <Text className="text-gray-300 leading-relaxed">
                Se unió como:{' '}
                <strong className="text-gray-100">{ROLE_LABELS[role]}</strong>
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
                Ver panel de la tienda
              </Button>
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

export default StoreInvitationAcceptedEmail;
