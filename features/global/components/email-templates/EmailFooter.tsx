import { Hr, Img, Link, Section, Text } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS, EMAIL_FONTS, LANZATE_URL, LOGO_URL } from '@/features/global/components/email-templates/constants';
import type { EmailFooterProps } from '@/features/global/types/email.types';

export function EmailFooter({ showDate = true }: EmailFooterProps) {
  return (
    <>
      <Hr style={{ borderColor: EMAIL_COLORS.border, margin: '28px 0 20px' }} />

      <Section style={{ textAlign: 'center', marginBottom: '8px' }}>
        <Link href={LANZATE_URL} style={{ textDecoration: 'none' }}>
          <Img
            src={LOGO_URL}
            width={20}
            height={20}
            alt="Lanzate"
            style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px' }}
          />
          <span
            style={{
              color: EMAIL_COLORS.primary,
              fontFamily: EMAIL_FONTS.mono,
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.14em',
              verticalAlign: 'middle',
              marginLeft: '8px',
            }}
          >
            LANZATE
          </span>
        </Link>
      </Section>

      {showDate && (
        <Section style={{ textAlign: 'center' }}>
          <Text
            style={{
              color: EMAIL_COLORS.faint,
              fontSize: '11px',
              margin: 0,
              fontFamily: EMAIL_FONTS.mono,
              letterSpacing: '0.05em',
            }}
          >
            {new Date().toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' })}
          </Text>
        </Section>
      )}
    </>
  );
}
