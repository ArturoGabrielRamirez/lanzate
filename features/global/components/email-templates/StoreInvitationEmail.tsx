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
import type { StoreInvitationEmailProps } from '@/features/global/types/email.types';

/**
 * StoreInvitationEmail template
 *
 * Sent when a store owner invites someone to become an employee.
 * Dark-themed branded email with prominent CTA and expiry notice.
 */
export function StoreInvitationEmail({
  storeName,
  inviterName,
  role,
  inviteUrl,
}: StoreInvitationEmailProps) {
  return (
    <EmailLayout preview={`${inviterName} te invitó a colaborar en ${storeName}`} subtitle="La plataforma para lanzar tu tienda">

      <Section className="mb-6">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">
          Tenés una invitación
        </Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          <span style={{ color: BRAND_COLOR }}>{inviterName}</span> te ha invitado a
          colaborar en la tienda{' '}
          <span style={{ color: BRAND_COLOR }}>{storeName}</span>.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          Serías parte del equipo como:{' '}
          <strong className="text-gray-100">{EMAIL_ROLE_LABELS[role]}</strong>
        </Text>
        <Text className="text-gray-300 leading-relaxed">
          Aceptá la invitación para acceder al panel de administración de la tienda
          con los permisos asignados.
        </Text>
      </Section>

      <EmailButton href={inviteUrl}>Ver invitación</EmailButton>

      <Section className="mb-6">
        <Text className="text-gray-500 text-xs text-center m-0">
          Este enlace expira en 7 días. Si no esperabas esta invitación, podés
          ignorar este correo.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default StoreInvitationEmail;
