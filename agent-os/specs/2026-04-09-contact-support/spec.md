# Specification: Contact Support System

## Goal
Complete the Lanzate contact/support system in two parts: a landing page contact form that sends notification emails to the Lanzate support team, and an internal reply page that lets support agents send branded reply emails back to users.

## User Stories
- As a visitor, I want to fill out a contact form with my name, email, category, and message so that the Lanzate support team is notified and can reply to me
- As a Lanzate support agent, I want to open a pre-filled reply page from the notification email and send a branded reply directly to the user

## Specific Requirements

**Extend contact form schema and form UI**
- Add `name` (string, required, min 2 chars, trimmed) and `category` (string, required, one of the valid values) to `features/landing/schemas/contact-form.schema.ts`
- Update `ContactFormInput` type in `features/landing/types/contact-form.types.ts` — it is inferred from the schema so the type updates automatically
- Valid category values: `technical`, `products`, `ecommerce`, `subdomain`, `billing`, `integrations`, `general`
- Add `InputField` for `name` (with `UserIcon`) above the existing `email` field in `contact-form.tsx`
- Add a category selector below `email` using shadcn `Select` + react-hook-form `Controller` (no `SelectField` wrapper component exists yet; wire manually using the same pattern used in products create form)
- Keep `contact-form-drawer.tsx` structure unchanged

**Add `replyTo` to `sendEmail` service**
- Add optional `replyTo?: string` parameter to `SendEmailInput` type in `features/global/types/email.types.ts`
- Add optional `replyTo` field to the `resend.emails.send()` call in `features/global/services/email.service.ts`

**Create `ContactNotificationEmail` template**
- File: `features/global/components/email-templates/ContactNotificationEmail.tsx`
- Follow the exact same structure as `WelcomeEmail.tsx`: import from `@react-email/components`, use `LOGO_URL`, `BRAND_COLOR`, `BG_DARK`, `BORDER_DARK`, `LANZATE_URL` from `constants.ts`, import props type from `email.types.ts`
- Content: branded header with logo, category badge with category-specific color, user info block (name + email), message block with left accent border, "Responder con template" `Button` linking to the reply URL, standard footer
- Reply URL format: `${LANZATE_URL}/en/reply?data=${base64url}` — encode `{email, name, category, message}` as JSON → `Buffer.from(JSON.stringify(data)).toString('base64')` → URL-safe replace (`+`→`-`, `/`→`_`, `=`→`''`)
- Category label/color maps from backup `email-template.tsx` must be kept as local constants inside the template function
- Export from `features/global/components/email-templates/index.ts`

**Add email prop types for new templates**
- Add `ContactNotificationEmailProps` interface to `features/global/types/email.types.ts` with fields: `name: string`, `email: string`, `category: string`, `message: string`
- Add `ReplyEmailProps` interface with fields: `recipientName?: string`, `category?: string`, `originalMessage: string`, `replyMessage: string`, `agentName?: string`

**Wire up `sendContactMessageAction`**
- Import and call `sendEmail()` from `features/global/services/email.service.ts` inside `send-contact-message.action.ts`
- The `to` recipient is the Lanzate support address — add `EMAIL_SUPPORT = 'soporte@mail.lanzate.app'` constant to `features/global/constants/email.constants.ts`
- Set `replyTo` to the user's email so agents can reply directly from their mail client
- Fire-and-forget pattern (`.catch(console.error)`) — never let email failure block the user-facing success response
- Subject line: `Nuevo mensaje de soporte - [category label]`

**Create `ReplyEmail` template**
- File: `features/global/components/email-templates/ReplyEmail.tsx`
- Adapt from `backup/features/global/components/contact-us/reply-email-template.tsx` to follow the current project pattern (import constants, use `ReplyEmailProps` from `email.types.ts`, same dark theme structure as `WelcomeEmail.tsx`)
- Content: branded header, greeting with recipient name, category badge, reply message block with left accent border, agent signature, original message quoted block, footer
- Export from `features/global/components/email-templates/index.ts`

**Create `sendSupportReplyAction`**
- File: `features/landing/actions/send-support-reply.action.ts`
- Define an inline yup schema for reply input: `recipientEmail` (required email), `recipientName` (optional string), `category` (optional string, one of valid values or empty), `originalMessage` (required string min 10), `replyMessage` (required string min 10), `agentName` (optional string)
- Validate, call `sendEmail()` with `ReplyEmail` template, fire-and-forget pattern
- Return `formatSuccess` with a translation key on completion

**Create reply page**
- File: `app/[locale]/(private)/reply/page.tsx`
- Server component outer shell (`ReplyPage`) that reads `searchParams.data` and passes decoded values as `defaultValues` to a client form component (`SupportReplyForm`)
- Decode in the server component: `JSON.parse(Buffer.from(dataParam, 'base64url').toString())` — wrap in try/catch, fall back to empty defaults on error
- `SupportReplyForm` is a `'use client'` component in `features/landing/components/support-reply-form.tsx` — uses the project `Form` component with `yupResolver`, `formAction={sendSupportReplyAction}`, `defaultValues` prop
- Fields: `recipientEmail` (InputField, type email, required), `recipientName` (InputField, optional), `category` (shadcn Select + Controller, optional), `originalMessage` (InputField as textarea, required, rows=4), `replyMessage` (InputField as textarea, required, rows=6), `agentName` (InputField, optional, default "El equipo de Lanzate")
- Page layout uses standard private page structure (no special container needed beyond what the private layout provides)
- No route guard beyond the existing `(private)` layout auth check

## Existing Code to Leverage

**`features/global/components/email-templates/WelcomeEmail.tsx`**
- This is the exact pattern to replicate for both new email templates: `@react-email/components` imports, `Tailwind` wrapper, dark theme classes, shared constants from `constants.ts`, props type from `email.types.ts`, named export + default export
- Do not deviate from this structure — same header/footer/`Hr` pattern must be used in `ContactNotificationEmail` and `ReplyEmail`

**`features/landing/components/contact-form.tsx` + `features/landing/actions/send-contact-message.action.ts`**
- The form already uses the `Form` component with `yupResolver`, `formAction`, `successMessage`, `loadingMessage`, `resetOnSuccess` — extend this existing pattern for `SupportReplyForm` on the reply page
- The action already uses `actionWrapper` + `formatSuccess` — wire in `sendEmail()` call following the same fire-and-forget pattern used in `features/auth/actions/handle-login.action.ts` (`fireLog` calls)

**`features/products/components/create-form/steps/type-specific-step.tsx`**
- Shows how to use shadcn `Select` + `SelectContent` + `SelectItem` + `SelectTrigger` + `SelectValue` from `@/features/shadcn/components/ui/select` together with react-hook-form `Controller` — replicate this pattern for the `category` field in both the contact form and reply page form

**`features/global/services/email.service.ts`**
- `sendEmail` is the single email-sending function used by all actions — extend its `SendEmailInput` type with optional `replyTo?: string` and pass it through to Resend's `emails.send()` call

**`features/global/constants/email.constants.ts`**
- Add `EMAIL_SUPPORT` constant here alongside `EMAIL_FROM` — this keeps all email address constants in one file

## Out of Scope
- Creating a `SelectField` wrapper component (use shadcn `Select` with `Controller` inline as done in existing product forms)
- Storing contact messages or replies in the database
- Admin list or history of contacts
- Email threading or ticket system
- Per-store support inbox (already has `StoreComingSoon` placeholder at `/stores/[subdomain]/support`)
- Reply page locale-awareness (hardcode `/en/reply` in the notification email link, matching the backup behavior)
- i18n translation keys for the reply page (Spanish labels hardcoded is acceptable for an internal agent tool)
- Authentication or additional role-based guard on the reply page beyond the existing `(private)` layout
- Email open/click tracking
