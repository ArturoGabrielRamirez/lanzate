import { Section, Text } from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { DigitalDownloadEmailProps } from '@/features/global/types/email.types';

/**
 * To the buyer: the digital products of their order are ready to download
 * (sales-digital-delivery-plan.md, fase 3). Sent once the order is charged in
 * full, or when the store releases it by hand. Each button goes to the store's
 * download page, never to the file itself: that page counts the downloads.
 */
export function DigitalDownloadEmail({ customerName, storeName, orderNumber, downloads }: DigitalDownloadEmailProps) {
  const many = downloads.length > 1;
  return (
    <EmailLayout preview={`Tu compra en ${storeName} ya se puede descargar`} subtitle={storeName}>
      <Section className="mb-6">
        <Text className="text-gray-100 leading-relaxed mb-4">
          {customerName ? `Hola ${customerName}, ` : ''}
          {many ? 'los productos digitales' : 'el producto digital'} de tu pedido {`#${orderNumber}`} en{' '}
          <strong style={{ color: BRAND_COLOR }}>{storeName}</strong> {many ? 'ya se pueden' : 'ya se puede'} descargar.
        </Text>
      </Section>

      {downloads.map((download) => (
        <Section key={download.url} className="mb-2">
          <Text className="text-gray-100 font-semibold text-center m-0 mb-3">{download.productName}</Text>
          <EmailButton href={download.url}>Descargar</EmailButton>
        </Section>
      ))}

      <Section className="mb-2">
        <Text className="text-gray-300 leading-relaxed text-sm">
          Guardá este email: con {many ? 'estos botones' : 'este botón'} podés volver a descargar
          {many ? ' tus productos' : ' tu producto'}. Si la tienda puso un límite de descargas, la página te dice cuántas te
          quedan. Si tenés algún problema, escribile a la tienda con el número de pedido.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default DigitalDownloadEmail;
