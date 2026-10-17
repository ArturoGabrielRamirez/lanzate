import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Text,
  Tailwind,
} from '@react-email/components';
import * as React from 'react';

import { EmailFooter } from '@/features/global/components/email-templates/EmailFooter';
import { EmailHeader } from '@/features/global/components/email-templates/EmailHeader';
import { BRAND_COLOR, BG_DARK, BORDER_DARK } from '@/features/global/components/email-templates/constants';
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
    <Html lang="es">
      <Head />
      <Preview>Respuesta a tu consulta - {categoryLabel ?? 'Lanzate'}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className={`bg-[${BG_DARK}] p-8 rounded-xl max-w-lg border border-[${BORDER_DARK}]`}>
            {/* Header */}
            <EmailHeader subtitle="Respuesta a tu consulta" />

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

            {/* Reply Message Block */}
            <Section
              className="bg-[#0f0f0f] p-6 rounded-lg border border-[#2a2a2a] mb-6"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-[15px] text-gray-100 leading-relaxed m-0 whitespace-pre-wrap">
                {replyMessage}
              </Text>
            </Section>

            {/* Agent Signature */}
            <Section className="mb-8">
              <Text className="text-[15px] text-gray-100 m-0 mb-1">
                Saludos,
              </Text>
              <Text className="text-[15px] font-semibold m-0" style={{ color: BRAND_COLOR }}>
                {agentName}
              </Text>
            </Section>

            {/* Original Message Quoted Block */}
            <Section className="bg-[#0a0a0a] p-5 rounded-lg border border-[#1a1a1a] mb-6">
              <Text className="text-xs text-gray-500 font-semibold uppercase tracking-wider m-0 mb-3">
                Tu mensaje original
              </Text>
              <Text className="text-sm text-gray-400 leading-relaxed m-0 whitespace-pre-wrap italic">
                {originalMessage}
              </Text>
            </Section>

            {/* Help CTA */}
            <Section className="text-center mb-6">
              <Text className="text-sm text-gray-400 m-0">
                ¿Necesitás más ayuda? Respondé directamente a este email.
              </Text>
            </Section>

            <EmailFooter />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default ReplyEmail;
