import { Button, Section } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS } from '@/features/global/components/email-templates/constants';
import type { EmailButtonProps } from '@/features/global/types/email.types';

/** Call-to-action button, centered, sharp corners. `danger` is for destructive confirmations. */
export function EmailButton({ href, children, variant = 'primary' }: EmailButtonProps) {
  const background = variant === 'danger' ? EMAIL_COLORS.danger : EMAIL_COLORS.primary;

  return (
    <Section style={{ textAlign: 'center', marginBottom: '24px' }}>
      <Button
        href={href}
        style={{
          backgroundColor: background,
          color: EMAIL_COLORS.primaryText,
          padding: '13px 28px',
          borderRadius: '2px',
          fontWeight: 700,
          fontSize: '15px',
          textDecoration: 'none',
          display: 'inline-block',
        }}
      >
        {children}
      </Button>
    </Section>
  );
}
