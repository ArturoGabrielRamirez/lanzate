import {
  Section,
  Text,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { FirstProductEmailProps } from '@/features/global/types/email.types';


/**
 * FirstProductEmail template
 *
 * Sent when a user creates their very first product.
 * Celebrates the milestone and encourages them to continue building their catalog.
 */
export function FirstProductEmail({ email, productName }: FirstProductEmailProps) {
  return (
    <EmailLayout preview="Tu primer producto ha sido creado" subtitle="¡Primer producto creado!">

      {/* Product name highlight */}
      <Section
        className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6 text-center"
        style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
      >
        <Text className="text-xs text-gray-400 m-0 mb-1">Tu primer producto</Text>
        <Text
          className="text-2xl font-bold m-0"
          style={{ color: BRAND_COLOR }}
        >
          {productName}
        </Text>
      </Section>

      {/* Body */}
      <Section className="mb-6">
        <Text className="text-gray-100 leading-relaxed mb-4">
          ¡Felicitaciones, <span style={{ color: BRAND_COLOR }}>{email}</span>! Acabás de
          crear tu primer producto:{' '}
          <strong style={{ color: BRAND_COLOR }}>{productName}</strong>.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          Este es un gran paso. Tu catálogo está tomando forma. Seguí agregando más
          productos para que tus clientes tengan más opciones para elegir.
        </Text>
        <Text className="text-gray-300 leading-relaxed">
          Accedé a tu panel desde{' '}
          <Link href={LANZATE_URL} className="text-[#fa6c4b] font-medium">
            lanzate.app
          </Link>{' '}
          para gestionar tu inventario y publicar más productos.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default FirstProductEmail;
