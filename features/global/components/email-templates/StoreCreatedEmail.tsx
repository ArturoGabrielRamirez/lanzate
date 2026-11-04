import {
  Section,
  Text,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { StoreCreatedEmailProps } from '@/features/global/types/email.types';


/**
 * StoreCreatedEmail template
 *
 * Sent after a user successfully creates their store.
 * Features the store name prominently and provides next-step guidance.
 */
export function StoreCreatedEmail({ email, storeName }: StoreCreatedEmailProps) {
  return (
    <EmailLayout preview={`Tu tienda ${storeName} ha sido creada`} subtitle="Tu tienda está lista">

      {/* Store name highlight */}
      <Section
        className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6 text-center"
        style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
      >
        <Text className="text-xs text-gray-400 m-0 mb-1">Tu nueva tienda</Text>
        <Text
          className="text-2xl font-bold m-0"
          style={{ color: BRAND_COLOR }}
        >
          {storeName}
        </Text>
      </Section>

      {/* Body */}
      <Section className="mb-6">
        <Text className="text-gray-100 leading-relaxed mb-4">
          ¡Felicitaciones, <span style={{ color: BRAND_COLOR }}>{email}</span>! Tu tienda{' '}
          <strong style={{ color: BRAND_COLOR }}>{storeName}</strong> fue creada
          exitosamente.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          Ahora podés empezar a agregar productos, personalizar tu tienda y comenzar a
          recibir pedidos.
        </Text>
        <Text className="text-gray-300 leading-relaxed">
          Accedé a tu panel de control desde{' '}
          <Link href={LANZATE_URL} className="text-[#fa6c4b] font-medium">
            lanzate.app
          </Link>{' '}
          para gestionar todo desde un solo lugar.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default StoreCreatedEmail;
