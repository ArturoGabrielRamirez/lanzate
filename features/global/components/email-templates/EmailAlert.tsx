import { Section } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS } from '@/features/global/components/email-templates/constants';
import type { EmailAlertProps } from '@/features/global/types/email.types';

/** A highlighted note with a colored left rule: success, danger, warning, info or the brand color. */
export function EmailAlert({ tone = 'primary', children }: EmailAlertProps) {
  return (
    <Section
      style={{
        backgroundColor: EMAIL_COLORS.panel,
        border: `1px solid ${EMAIL_COLORS.border}`,
        borderLeft: `4px solid ${EMAIL_COLORS[tone]}`,
        borderRadius: '2px',
        padding: '16px 20px',
        margin: '0 0 24px',
      }}
    >
      {children}
    </Section>
  );
}
