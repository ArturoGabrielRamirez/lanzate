import { Img, Section, Text } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS, EMAIL_FONTS, LOGO_URL } from '@/features/global/components/email-templates/constants';
import type { EmailHeaderProps } from '@/features/global/types/email.types';

export function EmailHeader({ subtitle, heading = 'Lanzate' }: EmailHeaderProps) {
  return (
    <Section style={{ textAlign: 'center', marginBottom: '28px' }}>
      <Img
        src={LOGO_URL}
        width={44}
        height={44}
        alt="Lanzate"
        style={{ margin: '0 auto 14px', borderRadius: '10px' }}
      />
      <Text
        style={{
          margin: '0 0 6px',
          color: EMAIL_COLORS.primary,
          fontFamily: EMAIL_FONTS.mono,
          fontSize: '18px',
          fontWeight: 700,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
        }}
      >
        {heading}
      </Text>
      <Text style={{ margin: 0, color: EMAIL_COLORS.muted, fontSize: '13px' }}>{subtitle}</Text>
    </Section>
  );
}
