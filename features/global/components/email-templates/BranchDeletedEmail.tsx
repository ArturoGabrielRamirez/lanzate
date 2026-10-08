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
import type { BranchDeletedEmailProps } from '@/features/global/types/email.types';

/**
 * BranchDeletedEmail template
 *
 * Sent to the store owner after a branch is archived (delete-branch.action.ts /
 * transfer-main-and-delete-branch.action.ts) — a branch can be archived by an
 * employee with can_manage_branches, not just the owner, and archiving is
 * irreversible (stock transferred/discarded, no "reopen"). Without this the
 * owner has no proactive signal, only the activity log on manual lookup
 * (docs/branch-delete.md #90).
 */
export function BranchDeletedEmail({
  storeName,
  branchName,
  deletedByEmail,
  stockResolutionType,
}: BranchDeletedEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>Se archivó la sucursal {branchName} en {storeName}</Preview>
      <Tailwind>
        <Body className="bg-black text-gray-100 font-sans p-4">
          <Container className="bg-[#1a1a1a] p-8 rounded-xl max-w-lg border border-[#2a2a2a]">
            {/* Header */}
            <Section className="text-center mb-8">
              <Heading className="text-[28px] font-bold mb-2" style={{ color: BRAND_COLOR }}>
                Lanzate
              </Heading>
              <Text className="text-gray-400 text-sm m-0">Sucursal archivada</Text>
            </Section>

            {/* Branch name highlight */}
            <Section
              className="bg-[#0f0f0f] p-5 rounded-lg border border-[#2a2a2a] mb-6 text-center"
              style={{ borderLeft: `4px solid ${BRAND_COLOR}` }}
            >
              <Text className="text-xs text-gray-400 m-0 mb-1">Sucursal archivada</Text>
              <Text className="text-2xl font-bold m-0" style={{ color: BRAND_COLOR }}>
                {branchName}
              </Text>
            </Section>

            {/* Body */}
            <Section className="mb-6">
              <Text className="text-gray-100 leading-relaxed mb-4">
                Se archivó la sucursal <strong style={{ color: BRAND_COLOR }}>{branchName}</strong> de tu
                tienda <span style={{ color: BRAND_COLOR }}>{storeName}</span>.
              </Text>
              {deletedByEmail ? (
                <Text className="text-gray-300 leading-relaxed mb-4">
                  Fue archivada por un empleado de tu equipo (<span style={{ color: BRAND_COLOR }}>{deletedByEmail}</span>) con
                  permiso para gestionar sucursales — no por vos.
                </Text>
              ) : null}
              {stockResolutionType === 'transfer' ? (
                <Text className="text-gray-300 leading-relaxed mb-4">
                  El stock que tenía se transfirió a otra sucursal.
                </Text>
              ) : stockResolutionType === 'discard' ? (
                <Text className="text-gray-300 leading-relaxed mb-4">
                  El stock que tenía se descartó, según se eligió al archivarla.
                </Text>
              ) : null}
              <Text className="text-gray-300 leading-relaxed">
                Esta acción es permanente — no existe una forma de reabrir una sucursal archivada.
                Sus pedidos, pagos y movimientos de inventario se conservan por motivos legales y
                de facturación, pero deja de recibir operaciones nuevas. Entrá a tu panel de
                control en{' '}
                <Link href={LANZATE_URL} className="text-[#e56c43] font-medium">
                  lanzate.app
                </Link>{' '}
                si no reconocés este cambio.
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

export default BranchDeletedEmail;
