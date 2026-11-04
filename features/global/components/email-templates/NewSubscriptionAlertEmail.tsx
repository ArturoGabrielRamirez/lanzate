import {
  Section,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { NewSubscriptionAlertEmailProps } from '@/features/global/types/email.types';

export function NewSubscriptionAlertEmail({
  userEmail,
  planName,
  nextBillingDate,
}: NewSubscriptionAlertEmailProps) {
  return (
    <EmailLayout preview={`Nueva suscripción: ${userEmail} activó ${planName}`} heading="Lanzate — Alerta Interna" subtitle="Nueva suscripción">

      {/* Info box */}
      <Section
        className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6"
        style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
      >
        <Text className="text-xs text-gray-400 m-0 mb-3 uppercase tracking-wider">
          🎉 Nueva suscripción activada
        </Text>
        <Text className="text-sm text-gray-400 m-0">Usuario</Text>
        <Text className="text-base font-mono font-bold m-0 mb-3" style={{ color: BRAND_COLOR }}>
          {userEmail}
        </Text>
        <Text className="text-sm text-gray-400 m-0">Plan</Text>
        <Text className="text-base font-bold m-0 mb-3" style={{ color: BRAND_COLOR }}>
          Lanzate {planName}
        </Text>
        {nextBillingDate && (
          <>
            <Text className="text-sm text-gray-400 m-0">Próximo cobro</Text>
            <Text className="text-base m-0 text-gray-200">{nextBillingDate}</Text>
          </>
        )}
      </Section>
    </EmailLayout>
  );
}

export default NewSubscriptionAlertEmail;
