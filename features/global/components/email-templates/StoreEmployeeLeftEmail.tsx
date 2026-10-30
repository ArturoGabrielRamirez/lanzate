import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { StoreEmployeeLeftEmailProps } from '@/features/global/types/email.types';

export function StoreEmployeeLeftEmail({
  leaverName,
  storeName,
  storeUrl,
}: StoreEmployeeLeftEmailProps) {
  return (
    <EmailLayout preview={`${leaverName} renunció al equipo de ${storeName}`} subtitle="Un miembro del equipo se fue">

      <Section className="mb-6">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">
          Cambio en tu equipo
        </Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          <span style={{ color: BRAND_COLOR }}>{leaverName}</span> renunció
          voluntariamente al equipo de{' '}
          <span style={{ color: BRAND_COLOR }}>{storeName}</span>.
        </Text>
        <Text className="text-gray-300 leading-relaxed">
          Su acceso fue revocado de forma inmediata. Podés invitar a alguien más desde
          el panel de empleados si necesitás reemplazarlo.
        </Text>
      </Section>

      <EmailButton href={storeUrl}>Ver panel de empleados</EmailButton>
    </EmailLayout>
  );
}

export default StoreEmployeeLeftEmail;
