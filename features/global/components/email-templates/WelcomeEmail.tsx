import {
  Section,
  Heading,
  Text,
} from '@react-email/components';
import * as React from 'react';

import { BRAND_COLOR } from '@/features/global/components/email-templates/constants';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';
import type { WelcomeEmailProps } from '@/features/global/types/email.types';


/**
 * WelcomeEmail template
 *
 * Sent after a user successfully creates an account.
 * Dark-themed branded email with Lanzate header and footer.
 */
export function WelcomeEmail({ email }: WelcomeEmailProps) {
  return (
    <EmailLayout preview="Bienvenido a Lanzate" subtitle="La plataforma para lanzar tu tienda">

      {/* Body */}
      <Section className="mb-6">
        <Heading className="text-xl font-semibold text-gray-100 mb-4">
          ¡Bienvenido a Lanzate!
        </Heading>
        <Text className="text-gray-100 leading-relaxed mb-4">
          Tu cuenta ha sido creada con el correo{' '}
          <span style={{ color: BRAND_COLOR }}>{email}</span>.
        </Text>
        <Text className="text-gray-300 leading-relaxed mb-4">
          Con Lanzate podés crear tu tienda online, gestionar productos, recibir pedidos y
          hacer crecer tu negocio — todo desde un solo lugar.
        </Text>
        <Text className="text-gray-300 leading-relaxed">
          Empezá creando tu primera tienda desde el panel de control. ¡Estamos aquí para
          ayudarte en cada paso!
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default WelcomeEmail;
