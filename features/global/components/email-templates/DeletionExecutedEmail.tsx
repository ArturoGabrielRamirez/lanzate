import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { DeletionExecutedEmailProps } from '@/features/global/types/email.types';

export function DeletionExecutedEmail({ email }: DeletionExecutedEmailProps) {
  return (
    <EmailLayout preview="Tu cuenta de Lanzate fue eliminada" subtitle="Cuenta eliminada">

      <Section className="mb-6">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">
          Tu cuenta fue eliminada
        </Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          La cuenta asociada a{' '}
          <span style={{ color: BRAND_COLOR }}>{email}</span> fue eliminada
          permanentemente.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          Tus datos personales fueron anonimizados. Cierta información puede ser
          retenida por hasta 7 años según requisitos legales (GDPR Art. 17).
        </Text>
        <Text className="text-gray-300 leading-relaxed">
          Si querés volver a usar Lanzate en el futuro, podés crear una nueva cuenta
          con el mismo correo.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default DeletionExecutedEmail;
