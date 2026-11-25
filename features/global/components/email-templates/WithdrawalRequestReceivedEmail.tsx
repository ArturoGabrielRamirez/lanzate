import { Section, Text } from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailCode } from '@/features/global/components/email-templates/EmailCode';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { WithdrawalRequestReceivedEmailProps } from '@/features/global/types/email.types';

/**
 * To the buyer: their right-of-withdrawal request was received (Disposición
 * 954/2025). The code is the proof of the request, so it goes big and the mail
 * says to keep it. The store answers; Lanzate only registers the request.
 */
export function WithdrawalRequestReceivedEmail({ customerName, storeName, code, storeUrl }: WithdrawalRequestReceivedEmailProps) {
  return (
    <EmailLayout preview={`Recibimos tu solicitud de arrepentimiento en ${storeName}`} subtitle={storeName}>
      <Section className="mb-2">
        <Text className="text-gray-100 leading-relaxed mb-4">
          {customerName ? `Hola ${customerName}, ` : ''}
          recibimos tu solicitud de arrepentimiento de compra en{' '}
          <strong style={{ color: BRAND_COLOR }}>{storeName}</strong>.
        </Text>
        <Text className="text-gray-100 leading-relaxed mb-2">Este es el código de tu solicitud:</Text>
      </Section>

      <EmailCode code={code} />

      <Section className="mb-4">
        <Text className="text-gray-300 leading-relaxed text-sm">
          Guardá este código: es la constancia de que pediste arrepentirte. La tienda va a revisar tu solicitud y
          responderte por este mismo medio para indicarte cómo devolver el producto y cómo recibís el reintegro.
        </Text>
      </Section>

      <Section className="mb-2">
        <EmailButton href={storeUrl}>Volver a la tienda</EmailButton>
      </Section>
    </EmailLayout>
  );
}

export default WithdrawalRequestReceivedEmail;
