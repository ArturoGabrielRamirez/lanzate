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
import {
  BRAND_COLOR,
  EMAIL_ROLE_LABELS,
} from '@/features/global/components/email-templates/constants';
import type { StoreInvitationAcceptedEmailProps } from '@/features/global/types/email.types';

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
            <EmailHeader subtitle="La plataforma para lanzar tu tienda" />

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
                <strong className="text-gray-100">{EMAIL_ROLE_LABELS[role]}</strong>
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

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default StoreInvitationAcceptedEmail;
