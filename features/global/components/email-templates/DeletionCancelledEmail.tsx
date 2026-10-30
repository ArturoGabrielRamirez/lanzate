import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { DeletionCancelledEmailProps } from '@/features/global/types/email.types';

export function DeletionCancelledEmail({ email }: DeletionCancelledEmailProps) {
  return (
    <EmailLayout preview="La eliminación de tu cuenta fue cancelada" subtitle="Tu cuenta está segura">

      <Section className="mb-6">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">
          Eliminación cancelada
        </Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          La solicitud de eliminación para{' '}
          <span style={{ color: BRAND_COLOR }}>{email}</span> fue cancelada exitosamente.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          Tu cuenta está activa y podés seguir usándola con normalidad. Todos tus datos,
          tiendas y configuraciones permanecen intactos.
        </Text>
        <Text className="text-gray-400 text-sm leading-relaxed">
          Si no realizaste esta cancelación, contactanos de inmediato.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default DeletionCancelledEmail;
