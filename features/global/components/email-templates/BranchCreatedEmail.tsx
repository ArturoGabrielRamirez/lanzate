import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Heading,
  Text,
  Hr,
  Tailwind,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import type { BranchCreatedEmailProps } from '@/features/global/types/email.types';

/**
 * BranchCreatedEmail template
 *
 * Sent to the store owner after a branch is created (create-branch.action.ts)
 * — a branch can be created by an employee with can_manage_branches, not
 * just the owner, so without this the owner has no proactive signal a new
 * branch exists short of checking the activity log manually
 * (docs/branch-create.md #71).
 */
export function BranchCreatedEmail({ storeName, branchName, createdByEmail }: BranchCreatedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Se creó una nueva sucursal en {storeName}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <Section className="text-center mb-8">
              <Heading className="text-[28px] font-bold mb-2" style={{ color: BRAND_COLOR }}>
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">Nueva sucursal</Text>
            </Section>

            {/* Branch name highlight */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6 text-center"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1">Sucursal nueva</Text>
              <Text className="text-2xl font-bold m-0" style={{ color: BRAND_COLOR }}>
                {branchName}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                Se agregó la sucursal <strong style={{ color: BRAND_COLOR }}>{branchName}</strong> a tu
                tienda <span style={{ color: BRAND_COLOR }}>{storeName}</span>.
              </Text>
              {createdByEmail ? (
                <Text className="text-gray-300 leading-relaxed mb-4">
                  Fue creada por un empleado de tu equipo (<span style={{ color: BRAND_COLOR }}>{createdByEmail}</span>) con
                  permiso para gestionar sucursales — no por vos.
                </Text>
              ) : null}
              <Text className="text-gray-300 leading-relaxed">
                Entrá a tu panel de control en{' '}
                <Link href={LANZATE_URL} className="text-[#e56c43] font-medium">
                  lanzate.app
                </Link>{' '}
                para revisarla y completar su configuración.
              </Text>
            </Section>

            {/* Footer */}
            <Hr className="border-gray-700 my-6" />
            <Section className="text-center">
              <Text className="text-xs text-gray-500 m-0 mb-2">
                Lanzate ·{' '}
                <Link href={LANZATE_URL} className="text-[#e56c43] no-underline font-medium">
                  lanzate.app
                </Link>
              </Text>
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

export default BranchCreatedEmail;
