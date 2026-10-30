import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import {
  BRAND_COLOR,
  EMAIL_ROLE_LABELS,
} from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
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
    <EmailLayout preview={`${accepterName} aceptó tu invitación para ${storeName}`} subtitle="La plataforma para lanzar tu tienda">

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

      <EmailButton href={storeUrl}>Ver panel de la tienda</EmailButton>
    </EmailLayout>
  );
}

export default StoreInvitationAcceptedEmail;
