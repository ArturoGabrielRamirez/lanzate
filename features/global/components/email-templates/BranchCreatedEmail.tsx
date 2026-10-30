import {
  Section,
  Text,
  Link,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR, LANZATE_URL } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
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
    <EmailLayout preview={`Se creó una nueva sucursal en ${storeName}`} subtitle="Nueva sucursal">

      {/* Branch name highlight */}
      <Section
        className="bg-[#141110] p-5 rounded-sm border border-[#302824] mb-6 text-center"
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
          <Link href={LANZATE_URL} className="text-[#fa6c4b] font-medium">
            lanzate.app
          </Link>{' '}
          para revisarla y completar su configuración.
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default BranchCreatedEmail;
