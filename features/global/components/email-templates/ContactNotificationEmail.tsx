import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Text,
  Tailwind,
  Button,
} from '@react-email/components';
import * as React from 'react';

import { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
import { EmailHeader } from '@/features/global/components/email-templates/EmailHeader';
import { APP_URL, BRAND_COLOR, BG_DARK, BORDER_DARK } from '@/features/global/components/email-templates/constants';
import { CATEGORY_LABELS } from '@/features/global/constants/contact-categories';
import type { ContactNotificationEmailProps } from '@/features/global/types/email.types';

/**
 * ContactNotificationEmail template
 *
 * Sent to the Lanzate support team when a visitor submits the contact form.
 * Contains the user's info, category badge, message, and a reply button
 * that pre-fills the agent reply page with the contact data.
 */
export function ContactNotificationEmail({ name, email, category, message }: ContactNotificationEmailProps) {
  const categoryLabel = CATEGORY_LABELS[category] ?? 'Soporte';

  const replyData = { email, name, category, message };
  const base64Data = Buffer.from(JSON.stringify(replyData)).toString('base64');
  const base64url = base64Data.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  const replyLink = `${APP_URL}/en/reply?data=${base64url}`;

  return (
    <Html lang="es">
      <Head />
      <Preview>Nuevo mensaje de soporte - {categoryLabel}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className={`bg-[${BG_DARK}] p-8 rounded-xl max-w-lg border border-[${BORDER_DARK}]`}>
            {/* Header */}
            <EmailHeader subtitle="Nuevo mensaje de soporte" />

            {/* Category Tag — industrial mono style */}
            <Section className="mb-6">
              <div
                style={{
                  display: 'inline-block',
                  padding: '3px 10px',
                  border: `1px solid ${BRAND_COLOR}50`,
                  fontFamily: 'monospace',
                  fontSize: '10px',
                  fontWeight: 600,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: BRAND_COLOR,
                }}
              >
                {categoryLabel}
              </div>
            </Section>

            {/* User Info Block */}
            <Section className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6">
              <div className="mb-3">
                <Text className="text-xs text-gray-400 m-0 mb-1">Nombre</Text>
                <Text className="text-base text-gray-100 font-medium m-0">
                  {name}
                </Text>
              </div>
              <div>
                <Text className="text-xs text-gray-400 m-0 mb-1">Email</Text>
                <Text className="text-base font-medium m-0" style={{ color: BRAND_COLOR }}>
                  {email}
                </Text>
              </div>
            </Section>

            {/* Message Block */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 font-semibold m-0 mb-2">
                MENSAJE
              </Text>
              <Text className="text-[15px] text-gray-100 leading-relaxed m-0 whitespace-pre-wrap">
                {message}
              </Text>
            </Section>

            {/* Reply Button */}
            <Section className="text-center mb-6">
              <Button
                href={replyLink}
                className="text-white px-8 py-3.5 rounded-lg no-underline font-semibold text-[15px] inline-block"
                style={{ backgroundColor: BRAND_COLOR, boxShadow: '0 4px 6px rgba(229, 108, 67, 0.3)' }}
              >
                Responder con template
              </Button>
              <Text className="text-xs text-gray-500 m-0 mt-3">
                Click para responder con el diseño de Lanzate
              </Text>
            </Section>

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default ContactNotificationEmail;
