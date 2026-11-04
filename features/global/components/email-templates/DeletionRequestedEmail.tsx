import {
  Section,
  Heading,
  Text,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { DeletionRequestedEmailProps } from '@/features/global/types/email.types';

export function DeletionRequestedEmail({ email, scheduledDate, gracePeriodDays }: DeletionRequestedEmailProps) {
  return (
    <EmailLayout preview={`Tu cuenta está programada para eliminación el ${scheduledDate}`} subtitle="Aviso de eliminación de cuenta">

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
          className="inline-block px-6 py-3 rounded-sm font-semibold text-white no-underline"
          style={{ backgroundColor: '#dc2626' }}
        >
          Cancelar eliminación
        </Link>
      </Section>
    </EmailLayout>
  );
}

export default DeletionRequestedEmail;
