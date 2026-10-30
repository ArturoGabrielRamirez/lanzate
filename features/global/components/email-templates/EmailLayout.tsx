import { Body, Container, Head, Html, Preview, Tailwind } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS, EMAIL_FONTS } from '@/features/global/components/email-templates/constants';
import { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
import { EmailHeader } from '@/features/global/components/email-templates/EmailHeader';
import type { EmailLayoutProps } from '@/features/global/types/email.types';

/**
 * The one frame every branded email shares: document, preview text, dark card with the
 * orange top rule, header (logo + wordmark) and footer. Templates only provide their content.
 * `Tailwind` stays inside so the content can keep using utility classes.
 */
export function EmailLayout({ preview, subtitle, heading, showDate = true, children }: EmailLayoutProps) {
  return (
    <Html lang="es">
      <Head>
        <meta name="color-scheme" content="dark" />
        <meta name="supported-color-schemes" content="dark" />
      </Head>
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body
          style={{
            backgroundColor: EMAIL_COLORS.page,
            color: EMAIL_COLORS.text,
            fontFamily: EMAIL_FONTS.sans,
            margin: 0,
            padding: '24px 12px',
          }}
        >
          <Container
            style={{
              backgroundColor: EMAIL_COLORS.card,
              border: `1px solid ${EMAIL_COLORS.border}`,
              borderTop: `3px solid ${EMAIL_COLORS.primary}`,
              borderRadius: '2px',
              maxWidth: '560px',
              padding: '32px',
            }}
          >
            <EmailHeader subtitle={subtitle} heading={heading} />
            {children}
            <EmailFooter showDate={showDate} />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
