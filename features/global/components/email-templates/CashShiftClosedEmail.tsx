import { Heading, Section, Text } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS, EMAIL_FONTS } from '@/features/global/components/email-templates/constants';
import { EmailAlert } from '@/features/global/components/email-templates/EmailAlert';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailInfoBlock } from '@/features/global/components/email-templates/EmailInfoBlock';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { CashShiftClosedEmailProps } from '@/features/global/types/email.types';

/**
 * CashShiftClosedEmail template
 *
 * The closing receipt of a cash shift (requirements S12, spec §4.13), sent to
 * the owner and the supervisors when a shift closes. The service hands the
 * sections already formatted, so this only lays them out.
 */
export function CashShiftClosedEmail({
  recipientName,
  storeName,
  registerName,
  branchName,
  sections,
  differenceNotice,
  detailUrl,
}: CashShiftClosedEmailProps) {
  return (
    <EmailLayout preview={`Cierre de ${registerName} (${branchName}) en ${storeName}`} subtitle="Cierre de caja">
      <Section className="mb-4">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">Hola, {recipientName}</Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          Se cerró un turno de <span style={{ color: EMAIL_COLORS.primary }}>{registerName}</span> ({branchName}) en{' '}
          <span style={{ color: EMAIL_COLORS.primary }}>{storeName}</span>. Este es el comprobante.
        </Text>
      </Section>

      {differenceNotice ? <EmailAlert tone="warning">
          <Text style={{ margin: 0, color: EMAIL_COLORS.text }}>{differenceNotice}</Text>
        </EmailAlert> : null}

      {sections.map((section) => (
        <Section key={section.title}>
          <Text
            style={{
              margin: '0 0 8px',
              color: EMAIL_COLORS.muted,
              fontFamily: EMAIL_FONTS.mono,
              fontSize: '11px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            {section.title}
          </Text>
          <EmailInfoBlock rows={section.rows} />
        </Section>
      ))}

      <EmailButton href={detailUrl}>Ver el turno</EmailButton>
    </EmailLayout>
  );
}

export default CashShiftClosedEmail;
