import { Section, Text } from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailInfoBlock } from '@/features/global/components/email-templates/EmailInfoBlock';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { WithdrawalRequestStoreEmailProps } from '@/features/global/types/email.types';

/**
 * To the store's owner: a buyer asked for the right of withdrawal and an order
 * of theirs was found by their email (Disposición 954/2025). The store has to
 * answer, so the mail carries the code, who asked, which order, and the way into
 * the panel.
 */
export function WithdrawalRequestStoreEmail({ storeName, code, customerName, customerEmail, orderNumber, isLate, panelUrl }: WithdrawalRequestStoreEmailProps) {
  return (
    <EmailLayout preview={`Solicitud de arrepentimiento ${code} en ${storeName}`} subtitle={storeName}>
      <Section className="mb-4">
        <Text className="text-gray-100 leading-relaxed mb-4">
          <strong style={{ color: BRAND_COLOR }}>{customerName}</strong> pidió arrepentirse de una compra en {storeName}.
          Tenés que revisar la solicitud y responderle.
        </Text>
      </Section>

      <EmailInfoBlock
        rows={[
          { label: 'Código', value: code },
          { label: 'Comprador', value: `${customerName} (${customerEmail})` },
          ...(orderNumber !== null ? [{ label: 'Pedido', value: `#${String(orderNumber).padStart(4, '0')}` }] : []),
        ]}
      />

      {isLate && (
        <Section className="mb-4">
          <Text className="text-gray-300 leading-relaxed text-sm">
            Ojo: el pedido tiene más de 10 días, así que puede estar fuera de plazo. La decisión es tuya.
          </Text>
        </Section>
      )}

      <Section className="mb-2">
        <EmailButton href={panelUrl}>Ver la solicitud</EmailButton>
      </Section>
    </EmailLayout>
  );
}

export default WithdrawalRequestStoreEmail;
