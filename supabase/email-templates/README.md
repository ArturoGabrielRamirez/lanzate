# Mails de autenticación de Supabase

Estos archivos se **generan** a partir de las mismas piezas de React Email que usan los mails que envía Lanzate (`features/global/components/email-templates/`). No se editan a mano: se cambia el diseño en esas piezas y se vuelven a generar.

```bash
bun run emails:supabase
```

El script que los genera es `scripts/build-supabase-email-templates.tsx`. Los marcadores `{{ .ConfirmationURL }}`, `{{ .Token }}`, etc. son de Supabase y se dejan tal cual.

## Dónde pegarlos

Supabase Dashboard → Authentication → Emails → Templates. Pegá el contenido de cada archivo en la plantilla que corresponde:

| Archivo | Plantilla en Supabase | Asunto sugerido |
|---|---|---|
| `confirm-signup.html` | Confirm sign up | Confirmá tu cuenta de Lanzate |
| `invite-user.html` | Invite user | Te invitaron a Lanzate |
| `magic-link.html` | Magic link | Tu código de verificación de Lanzate |
| `change-email.html` | Change email address | Confirmá tu nuevo correo en Lanzate |
| `reset-password.html` | Reset password | Restablecé tu contraseña de Lanzate |
| `reauthentication.html` | Reauthentication | Tu código para reautenticarte en Lanzate |

El logo se pide a `https://lanzate.app/brand/logo.png`, una imagen y no un `<svg>` incrustado: Gmail y Outlook eliminan los `<svg>`.
