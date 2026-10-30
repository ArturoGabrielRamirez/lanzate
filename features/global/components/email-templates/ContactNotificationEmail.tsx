import {
  Section,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { APP_URL, BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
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
    <EmailLayout preview={`Nuevo mensaje de soporte - ${categoryLabel}`} subtitle="Nuevo mensaje de soporte">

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
      <Section className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6">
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
        className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6"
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
        <EmailButton href={replyLink}>Responder con template</EmailButton>
        <Text className="text-xs text-gray-500 m-0 mt-3">
          Click para responder con el diseño de Lanzate
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default ContactNotificationEmail;
