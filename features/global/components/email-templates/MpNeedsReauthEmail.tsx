import {
  Section,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { MpNeedsReauthEmailProps } from '@/features/global/types/email.types';

export function MpNeedsReauthEmail({ email, storeName, settingsUrl }: MpNeedsReauthEmailProps) {
  return (
    <EmailLayout preview={`Tu conexión con MercadoPago expiró — ${storeName} necesita ser reactivada`} subtitle="Acción requerida">

      {/* Alert box */}
      <Section
        className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6"
        style={{ borderLeft: '4px solid #ef4444' }}
      >
        <Text className="text-xs text-gray-400 m-0 mb-3 uppercase tracking-wider">
          ⚠️ Conexión MP expirada
        </Text>
        <Text className="text-sm text-gray-400 m-0">Tienda</Text>
        <Text className="text-base font-bold m-0" style={{ color: BRAND_COLOR }}>
          {storeName}
        </Text>
      </Section>

      {/* Body */}
      <Section className="mb-6">
        <Text className="text-gray-100 leading-relaxed mb-4">
          Hola <span style={{ color: BRAND_COLOR }}>{email}</span>,
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          La conexión de tu tienda <strong style={{ color: BRAND_COLOR }}>{storeName}</strong> con
          MercadoPago venció y no pudo renovarse automáticamente.
        </Text>
        <Text className="text-gray-300 leading-relaxed">
          Mientras esté desconectada, los cobros con MercadoPago no estarán disponibles en tu tienda.
          Reconectá en menos de un minuto desde la configuración de pagos.
        </Text>
      </Section>

      {/* CTA */}
      <EmailButton href={settingsUrl}>Reconectar MercadoPago</EmailButton>
    </EmailLayout>
  );
}

export default MpNeedsReauthEmail;
