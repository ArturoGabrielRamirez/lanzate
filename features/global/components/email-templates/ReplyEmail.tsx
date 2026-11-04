import {
  Section,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import { CATEGORY_LABELS } from '@/features/global/constants/contact-categories';
import type { ReplyEmailProps } from '@/features/global/types/email.types';

/**
 * ReplyEmail template
 *
 * Sent to the user when a Lanzate support agent sends a reply.
 * Contains the agent's reply, agent signature, and the user's original message quoted below.
 */
export function ReplyEmail({
  recipientName,
  category,
  originalMessage,
  replyMessage,
  agentName = 'El equipo de Lanzate',
}: ReplyEmailProps) {
  const categoryLabel = category ? (CATEGORY_LABELS[category] ?? 'Soporte') : null;

  return (
    <EmailLayout preview={`Respuesta a tu consulta - ${categoryLabel ?? 'Lanzate'}`} subtitle="Respuesta a tu consulta">

      {/* Greeting */}
      <Section className="mb-6">
        <Text className="text-base text-gray-100 m-0">
          Hola {recipientName ?? '👋'},
        </Text>
      </Section>

      {/* Category Tag — industrial mono style */}
      {categoryLabel && (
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
      )}

      {/* Reply Message Block — same card treatment as MENSAJE in ContactNotification */}
      <Section
        style={{
          backgroundColor: '#141110',
          padding: '20px',
          borderRadius: '8px',
          border: '1px solid #302824',
          borderLeft: `4px solid ${BRAND_COLOR}`,
          marginBottom: '24px',
        }}
      >
        <Text
          style={{
            fontFamily: 'monospace',
            fontSize: '10px',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#6b7280',
            margin: '0 0 8px 0',
          }}
        >
          Respuesta
        </Text>
        <Text style={{ fontSize: '15px', color: '#f3f4f6', lineHeight: '1.6', margin: 0, whiteSpace: 'pre-wrap' }}>
          {replyMessage}
        </Text>
      </Section>

      {/* Agent Signature — industrial, no orange */}
      <Section style={{ marginBottom: '32px' }}>
        <Text style={{ fontSize: '14px', color: '#9ca3af', margin: '0 0 2px 0' }}>
          Saludos,
        </Text>
        <Text
          style={{
            fontFamily: 'monospace',
            fontSize: '11px',
            fontWeight: 600,
            letterSpacing: '0.08em',
            color: '#d1d5db',
            margin: 0,
          }}
        >
          {agentName.toUpperCase()}
        </Text>
      </Section>

      {/* Original Message Quoted Block */}
      <Section
        style={{
          backgroundColor: '#111',
          padding: '16px 20px',
          borderRadius: '8px',
          border: '1px solid #302824',
          marginBottom: '24px',
        }}
      >
        <Text
          style={{
            fontFamily: 'monospace',
            fontSize: '10px',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#6b7280',
            margin: '0 0 8px 0',
          }}
        >
          Tu mensaje original
        </Text>
        <Text style={{ fontSize: '13px', color: '#9ca3af', lineHeight: '1.5', margin: 0, fontStyle: 'italic', whiteSpace: 'pre-wrap' }}>
          {originalMessage}
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default ReplyEmail;
