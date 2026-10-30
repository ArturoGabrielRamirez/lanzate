import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { StoreEmployeeRemovedEmailProps } from '@/features/global/types/email.types';

export function StoreEmployeeRemovedEmail({
  employeeName,
  storeName,
  removerName,
}: StoreEmployeeRemovedEmailProps) {
  return (
    <EmailLayout preview={`Ya no sos parte del equipo de ${storeName}`} subtitle="Acceso revocado">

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
    </EmailLayout>
  );
}

export default StoreEmployeeRemovedEmail;
