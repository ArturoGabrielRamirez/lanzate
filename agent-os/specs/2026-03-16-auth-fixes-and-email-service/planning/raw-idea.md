# Raw Idea: Auth Fixes and Email Service

## Problems to solve

1. **Fix signin form (email/password)** — Verify the full signin flow works end-to-end: form submission → actionWrapper → Supabase signInWithPassword → success redirect to /dashboard OR proper error display via toast/inline errors.

2. **Fix password reset flow** — Supabase sends the reset token as a URL fragment hash (#access_token=...) which cannot be read server-side. Need a client-side handler that intercepts the hash, exchanges it for a session, then PasswordResetForm can update the password.

3. **Implement Resend email service + 4 email templates** — Install resend SDK + @react-email/components, create branded email templates for: signup welcome, password reset, store creation, first product creation. Emails fire-and-forget (non-blocking).
