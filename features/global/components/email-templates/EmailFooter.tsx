import { Hr, Img, Link, Section, Text } from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL, LOGO_URL } from '@/features/global/components/email-templates/constants';

export function EmailFooter() {
  return (
    <>
      <Hr style={{ borderColor: '#2a2a2a', margin: '24px 0' }} />

      {/* Logo signature */}
      <Section style={{ textAlign: 'center', marginBottom: '8px' }}>
        <Link href={LANZATE_URL} style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <Img
            src={LOGO_URL}
            width={20}
            height={20}
            alt="Lanzate"
            style={{ display: 'inline-block', verticalAlign: 'middle', borderRadius: '4px' }}
          />
          <span style={{ color: BRAND_COLOR, fontFamily: 'monospace', fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', verticalAlign: 'middle' }}>
            LANZATE
          </span>
        </Link>
      </Section>

      <Section style={{ textAlign: 'center' }}>
        <Text style={{ color: '#555', fontSize: '11px', margin: '0', fontFamily: 'monospace', letterSpacing: '0.05em' }}>
          {new Date().toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </Text>
      </Section>
    </>
  );
}
