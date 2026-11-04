import { Section, Text } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS, EMAIL_FONTS } from '@/features/global/components/email-templates/constants';
import type { EmailCodeProps } from '@/features/global/types/email.types';

/** A verification code shown big and spaced, inside its own panel. */
export function EmailCode({ code }: EmailCodeProps) {
  return (
    <Section
      style={{
        textAlign: 'center',
        backgroundColor: EMAIL_COLORS.panel,
        border: `1px solid ${EMAIL_COLORS.border}`,
        borderRadius: '2px',
        padding: '20px 12px',
        margin: '20px 0',
      }}
    >
      <Text
        style={{
          margin: 0,
          color: EMAIL_COLORS.primary,
          fontFamily: EMAIL_FONTS.mono,
          fontSize: '36px',
          fontWeight: 700,
          letterSpacing: '0.3em',
        }}
      >
        {code}
      </Text>
    </Section>
  );
}
