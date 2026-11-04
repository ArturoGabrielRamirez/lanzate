import { Section, Text } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS, EMAIL_FONTS } from '@/features/global/components/email-templates/constants';
import type { EmailInfoBlockProps } from '@/features/global/types/email.types';

/** Label and value pairs (store, branch, plan...) in one bordered panel. */
export function EmailInfoBlock({ rows }: EmailInfoBlockProps) {
  return (
    <Section
      style={{
        backgroundColor: EMAIL_COLORS.panel,
        border: `1px solid ${EMAIL_COLORS.border}`,
        borderRadius: '2px',
        padding: '16px 20px',
        margin: '0 0 24px',
      }}
    >
      {rows.map((row) => (
        <div key={row.label} style={{ marginBottom: '10px' }}>
          <Text
            style={{
              margin: '0 0 2px',
              color: EMAIL_COLORS.muted,
              fontFamily: EMAIL_FONTS.mono,
              fontSize: '11px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            {row.label}
          </Text>
          <Text
            style={{
              margin: 0,
              color: row.highlight ? EMAIL_COLORS.primary : EMAIL_COLORS.text,
              fontSize: '15px',
              fontWeight: 600,
            }}
          >
            {row.value}
          </Text>
        </div>
      ))}
    </Section>
  );
}
