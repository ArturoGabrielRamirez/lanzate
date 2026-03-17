## Feature: Email Change on /profile/security/email

### What
Add a new sub-route `/profile/security/email` to the profile security section that allows users to change their email address. Also add "Email" as a nav item in the profile sidebar's security sub-nav (between Password and 2FA).

### Context
- Supabase "Secure email change" sends confirmation to BOTH old and new email
- When `supabase.auth.updateUser({ email })` is called, `authUser.new_email` is set
- `new_email` disappears (and `authUser.email` updates) only when BOTH emails confirm
- Cannot reliably detect WHICH individual email confirmed first via standard SDK
- Backup had a polling approach with `email_change_requests` DB table — worth rescuing

### Approach
1. New DB table `email_change_requests` (Prisma model) to track pending requests:
   - userId, oldEmail, newEmail, completed, expiresAt (1 hour), createdAt
2. New page `/profile/security/email` with EmailChangePageContent component
3. Two states on the page:
   - **No pending request**: Show EmailChangeForm (new email + current password for verification)
   - **Pending request**: Show EmailChangePendingStatus with 2 step indicators ("1 de 2 confirmaciones recibidas" if we detect one, or both pending)
4. Detection: on page load compare `authUser.new_email` and `authUser.email` vs DB record to determine state
5. Completion detection: when `authUser.email !== dbUser.email` and `authUser.new_email` is null → sync DB user email and mark request complete
6. Step progress: show "1 de 2 confirmado" (generic, not specifying which) based on... actually we can only say "0 de 2" or "completado" — be honest in spec
7. "Verificar estado" button (manual check) + check on page load — no automatic polling
8. Cancel pending request button
9. Sidebar update: add Email item in security sub-nav, fix Password active state

### Sidebar changes
In `features/profile/components/profile-admin-sidebar.tsx`:
- Fix `active: true` hardcoded on Password → `active: subSegment === ''`
- Add Email item: `{ icon: <Mail />, label: t('email'), href: \`\${profileBase}/security/email\`, active: subSegment === 'email' }`
- Order: Password, Email, 2FA, Sessions

### Activity logs
- EMAIL_CHANGE_REQUEST (when initiated)
- EMAIL_CHANGE_CANCELLED (when cancelled)
- EMAIL_CHANGE_COMPLETED (when both confirmed and synced)

### i18n
Keys under `auth.security.email` namespace (es + en)
