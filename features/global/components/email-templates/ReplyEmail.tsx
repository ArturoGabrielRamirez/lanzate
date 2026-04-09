import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Img,
  Heading,
  Text,
  Hr,
  Tailwind,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { LOGO_URL, BRAND_COLOR, BG_DARK, BORDER_DARK, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import type { ReplyEmailProps } from '@/features/global/types/email.types';

const CATEGORY_LABELS: Record<string, string> = {
  technical: 'Problema técnico',
  products: 'Gestión de productos',
  ecommerce: 'E-commerce y ventas',
  subdomain: 'Subdominios y dominio',
  billing: 'Cuenta y facturación',
  integrations: 'Integraciones',
  general: 'Consulta general',
};

const CATEGORY_COLORS: Record<string, string> = {
  technical: '#ef4444',
  products: '#f59e0b',
  ecommerce: '#10b981',
  subdomain: '#3b82f6',
  billing: '#8b5cf6',
  integrations: '#ec4899',
  general: '#6b7280',
};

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
  const categoryColor = category ? (CATEGORY_COLORS[category] ?? BRAND_COLOR) : BRAND_COLOR;

  return (
    <Html lang="es">
      <Head />
      <Preview>Respuesta a tu consulta - {categoryLabel ?? 'Lanzate'}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className={`bg-[${BG_DARK}] p-8 rounded-xl max-w-lg border border-[${BORDER_DARK}]`}>
            {/* Header */}
            <Section className="text-center mb-8">
              <div className="flex items-center justify-center gap-3 mb-2">
                <Img
                  src={LOGO_URL}
                  width="32"
                  height="32"
                  alt="Lanzate"
                  className="inline-block"
                />
                <Heading
                  className="text-[28px] font-bold m-0 inline-block"
                  style={{ color: BRAND_COLOR }}
                >
                  Lanzate
                </Heading>
              </div>
              <Text className="text-gray-400 text-sm m-0">
                Respuesta a tu consulta
              </Text>
            </Section>

            {/* Greeting */}
            <Section className="mb-6">
              <Text className="text-base text-gray-100 m-0">
                Hola {recipientName ?? '👋'},
              </Text>
            </Section>

            {/* Category Badge */}
            {categoryLabel && (
              <Section className="mb-6">
                <div
                  className="inline-block px-4 py-2 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: categoryColor + '20',
                    color: categoryColor,
                    border: `1px solid ${categoryColor}40`,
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

            {/* Footer */}
            <Hr className="border-gray-700 my-6" />
            <Section className="text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <Img src={LOGO_URL} width="16" height="16" alt="" className="inline-block" />
                <Text className="text-xs text-gray-500 m-0 inline-block">
                  Este email fue enviado por{' '}
                  <Link href={LANZATE_URL} className="text-[#e56c43] no-underline font-medium">
                    lanzate.app
                  </Link>
                </Text>
              </div>
              <Text className="text-xs text-gray-600 m-0">
                {new Date().toLocaleDateString('es-ES', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default ReplyEmail;
