/**
 * Builds the HTML of the Supabase Auth emails from the same React Email pieces as the
 * emails Lanzate sends itself, so every email shares one design.
 *
 * Run with `bun run emails:supabase`. It writes `supabase/email-templates/*.html`; paste each
 * file into Supabase Dashboard > Authentication > Emails (see the README next to them).
 * The `{{ .Something }}` markers are Supabase's own placeholders and are left untouched.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

import { render } from '@react-email/components';
import * as React from 'react';

import { EMAIL_COLORS } from '@/features/global/components/email-templates/constants';
import { EmailAlert } from '@/features/global/components/email-templates/EmailAlert';
import { EmailButton } from '@/features/global/components/email-templates/EmailButton';
import { EmailCode } from '@/features/global/components/email-templates/EmailCode';
import { EmailInfoBlock } from '@/features/global/components/email-templates/EmailInfoBlock';
import { EmailLayout } from '@/features/global/components/email-templates/EmailLayout';

const OUTPUT_DIR = 'supabase/email-templates';

const paragraph = (text: React.ReactNode, last = false) => (
  <p style={{ margin: last ? 0 : '0 0 12px', color: EMAIL_COLORS.text, fontSize: '15px', lineHeight: 1.7 }}>{text}</p>
);

const note = (text: string) => (
  <p style={{ margin: '0 0 24px', color: EMAIL_COLORS.faint, fontSize: '13px', textAlign: 'center' }}>{text}</p>
);

const templates: { file: string; element: React.ReactElement }[] = [
  {
    file: 'confirm-signup',
    element: (
      <EmailLayout preview="Confirmá tu dirección de correo para activar tu cuenta" subtitle="Confirmá tu registro" showDate={false}>
        <EmailAlert tone="success">
          {paragraph('¡Bienvenido a Lanzate!')}
          {paragraph('Hacé clic en el botón de abajo para confirmar tu dirección de correo y activar tu cuenta.', true)}
        </EmailAlert>
        <EmailButton href="{{ .ConfirmationURL }}">Confirmar mi cuenta</EmailButton>
        {note('Este enlace expirará en 24 horas.')}
      </EmailLayout>
    ),
  },
  {
    file: 'invite-user',
    element: (
      <EmailLayout preview="Te invitaron a crear una cuenta en Lanzate" subtitle="Fuiste invitado" showDate={false}>
        <EmailAlert tone="info">
          {paragraph('¡Tenés una invitación!')}
          {paragraph(
            <>
              Fuiste invitado a crear una cuenta en <strong style={{ color: EMAIL_COLORS.primary }}>{'{{ .SiteURL }}'}</strong>. Hacé
              clic en el botón de abajo para aceptar la invitación y comenzar.
            </>,
            true,
          )}
        </EmailAlert>
        <EmailButton href="{{ .ConfirmationURL }}">Aceptar invitación</EmailButton>
      </EmailLayout>
    ),
  },
  {
    file: 'magic-link',
    element: (
      <EmailLayout preview="Tu código de verificación de Lanzate" subtitle="Código de verificación" showDate={false}>
        <EmailAlert tone="primary">{paragraph('Tu código de verificación es:', true)}</EmailAlert>
        <EmailCode code="{{ .Token }}" />
        {note('Este código expira en 5 minutos. Si no lo pediste, ignorá este mensaje.')}
      </EmailLayout>
    ),
  },
  {
    file: 'change-email',
    element: (
      <EmailLayout preview="Confirmá el cambio de tu correo electrónico" subtitle="Cambio de correo electrónico" showDate={false}>
        <EmailInfoBlock
          rows={[
            { label: 'Email actual', value: '{{ .Email }}' },
            { label: 'Nuevo email', value: '{{ .NewEmail }}', highlight: true },
          ]}
        />
        <EmailAlert tone="warning">
          {paragraph('Hacé clic en el botón de abajo para confirmar el cambio de tu dirección de correo electrónico.', true)}
        </EmailAlert>
        <EmailButton href="{{ .ConfirmationURL }}">Confirmar cambio</EmailButton>
      </EmailLayout>
    ),
  },
  {
    file: 'reset-password',
    element: (
      <EmailLayout preview="Restablecé tu contraseña de Lanzate" subtitle="Restablecer contraseña" showDate={false}>
        <EmailAlert tone="danger">
          {paragraph('Solicitaste restablecer tu contraseña.')}
          {paragraph(
            'Hacé clic en el botón de abajo para crear una nueva contraseña. Si no solicitaste este cambio, podés ignorar este mensaje.',
            true,
          )}
        </EmailAlert>
        <EmailButton href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/update-password">
          Restablecer contraseña
        </EmailButton>
        {note('Este enlace expirará en 1 hora.')}
      </EmailLayout>
    ),
  },
  {
    file: 'reauthentication',
    element: (
      <EmailLayout preview="Tu código para reautenticarte en Lanzate" subtitle="Reautenticación" showDate={false}>
        <EmailAlert tone="info">{paragraph('Ingresá el siguiente código para reautenticarte:', true)}</EmailAlert>
        <EmailCode code="{{ .Token }}" />
        {note('Este código expira pronto. Si no lo pediste, ignorá este mensaje.')}
      </EmailLayout>
    ),
  },
];

mkdirSync(OUTPUT_DIR, { recursive: true });

for (const { file, element } of templates) {
  const html = await render(element);
  writeFileSync(`${OUTPUT_DIR}/${file}.html`, html, 'utf-8');
  console.log(`wrote ${OUTPUT_DIR}/${file}.html`);
}
