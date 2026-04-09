# Task Breakdown: Contact Support System

## Overview
Total Tasks: 4 groups, 24 sub-tasks

## Task List

### Group 1: Foundation — Types & Service Extension

#### Task Group 1: Types and Email Service
**Dependencies:** None

- [x] 1.0 Complete foundation layer
  - [x] 1.1 Write 2-4 focused tests for the email service `replyTo` extension
    - Test that `sendEmail` passes `replyTo` to `resend.emails.send()` when provided
    - Test that `sendEmail` omits `replyTo` from the call when not provided
    - Mock `Resend` to avoid real API calls
  - [x] 1.2 Add `replyTo` to `SendEmailInput` in `features/global/types/email.types.ts`
    - Add optional field: `replyTo?: string`
  - [x] 1.3 Add `ContactNotificationEmailProps` to `features/global/types/email.types.ts`
    - Fields: `name: string`, `email: string`, `category: string`, `message: string`
  - [x] 1.4 Add `ReplyEmailProps` to `features/global/types/email.types.ts`
    - Fields: `recipientName?: string`, `category?: string`, `originalMessage: string`, `replyMessage: string`, `agentName?: string`
  - [x] 1.5 Add `replyTo` field to `resend.emails.send()` call in `features/global/services/email.service.ts`
    - Destructure `replyTo` from the `SendEmailInput` parameter
    - Pass it into the Resend call only when it has a value
  - [x] 1.6 Add `EMAIL_SUPPORT` constant to `features/global/constants/email.constants.ts`
    - Value: `'soporte@mail.lanzate.app'`
  - [x] 1.7 Ensure foundation tests pass
    - Run ONLY the 2-4 tests written in 1.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 1.1 pass
- `SendEmailInput` has an optional `replyTo` field
- `email.service.ts` forwards `replyTo` to Resend when provided
- `ContactNotificationEmailProps` and `ReplyEmailProps` are defined in `email.types.ts`
- `EMAIL_SUPPORT` constant is exported from `email.constants.ts`

---

### Group 2: Email Templates

#### Task Group 2: Branded Email Templates
**Dependencies:** Task Group 1

- [x] 2.0 Complete email templates
  - [x] 2.1 Write 2-4 focused tests for email template rendering
    - Test that `ContactNotificationEmail` renders the user name and message content
    - Test that `ContactNotificationEmail` builds the correct base64url reply URL in the "Responder" button href
    - Test that `ReplyEmail` renders the reply message and agent signature
  - [x] 2.2 Create `ContactNotificationEmail` template at `features/global/components/email-templates/ContactNotificationEmail.tsx`
    - Import from `@react-email/components`, `* as React from 'react'`
    - Import `LOGO_URL`, `BRAND_COLOR`, `BG_DARK`, `BORDER_DARK`, `LANZATE_URL` from `./constants`
    - Import `ContactNotificationEmailProps` from `@/features/global/types/email.types`
    - Branded dark header: logo image + "Lanzate" heading in `BRAND_COLOR`
    - Category badge: use local `CATEGORY_LABELS` and `CATEGORY_COLORS` maps (sourced from backup `email-template.tsx`) to render a colored inline badge
    - User info block: display `name` and `email`
    - Message block: left accent border styled with `BRAND_COLOR`
    - "Responder con template" `Button` linking to reply URL
    - Reply URL: encode `{ email, name, category, message }` as JSON, convert to base64, replace `+`→`-`, `/`→`_`, strip `=`, prepend `${LANZATE_URL}/en/reply?data=`
    - Standard footer with logo, `lanzate.app` link, and current date
    - Export as named function `ContactNotificationEmail`
  - [x] 2.3 Create `ReplyEmail` template at `features/global/components/email-templates/ReplyEmail.tsx`
    - Adapt from `backup/features/global/components/contact-us/reply-email-template.tsx`
    - Import from `@react-email/components`, `* as React from 'react'`
    - Import `LOGO_URL`, `BRAND_COLOR`, `BG_DARK`, `BORDER_DARK`, `LANZATE_URL` from `./constants`
    - Import `ReplyEmailProps` from `@/features/global/types/email.types`
    - Branded dark header: same structure as other templates
    - Greeting block using `recipientName` (fallback to generic greeting)
    - Category badge (same local maps as `ContactNotificationEmail`, share logic via local constants in each file — no shared helper)
    - Reply message block with left accent border styled with `BRAND_COLOR`
    - Agent signature block: display `agentName` (fallback `"El equipo de Lanzate"`)
    - Original message quoted block: visually distinct (dimmer text, border)
    - Standard footer
    - Export as named function `ReplyEmail`
  - [x] 2.4 Export both new templates from `features/global/components/email-templates/index.ts`
    - Add: `export { ContactNotificationEmail } from './ContactNotificationEmail'`
    - Add: `export { ReplyEmail } from './ReplyEmail'`
  - [x] 2.5 Ensure email template tests pass
    - Run ONLY the 2-4 tests written in 2.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 2.1 pass
- `ContactNotificationEmail` renders all required sections and produces a valid base64url reply URL
- `ReplyEmail` renders all required sections including the quoted original message
- Both templates are exported from the index

---

### Group 3: Contact Form — Schema, UI, and Action

#### Task Group 3: Contact Form Extension
**Dependencies:** Task Group 1

- [x] 3.0 Complete contact form layer
  - [x] 3.1 Write 2-4 focused tests for the contact form action
    - Test that `sendContactMessageAction` returns a success response with valid input including `name` and `category`
    - Test that it returns a validation error when `name` is missing
    - Test that it returns a validation error when `category` is not one of the allowed values
  - [x] 3.2 Extend schema in `features/landing/schemas/contact-form.schema.ts`
    - Add `name`: `yup.string().required().min(2).trim()`
    - Add `category`: `yup.string().required().oneOf(['technical', 'products', 'ecommerce', 'subdomain', 'billing', 'integrations', 'general'])`
    - Keep existing `email` and `message` fields unchanged
    - `ContactFormInput` in `features/landing/types/contact-form.types.ts` updates automatically via `yup.InferType` — no manual edit needed
  - [x] 3.3 Update `contact-form.tsx` to add `name` and `category` fields
    - Add `import { UserIcon, ... } from 'lucide-react'`
    - Add `InputField` for `name` with `UserIcon` as `startIcon`, placed above the existing `email` field
    - Add category selector below the `email` field using shadcn `Select` + react-hook-form `Controller` — wire manually without a `SelectField` wrapper, following the same pattern used in the products create form
    - Valid category options (Spanish labels matching backup): `technical`, `products`, `ecommerce`, `subdomain`, `billing`, `integrations`, `general`
    - Apply same `className='dark:bg-input! bg-card/75'` to the `Select` trigger as other fields use
  - [x] 3.4 Wire up email sending in `send-contact-message.action.ts`
    - Import `sendEmail` from `@/features/global/services/email.service`
    - Import `EMAIL_SUPPORT` from `@/features/global/constants/email.constants`
    - Import `ContactNotificationEmail` from `@/features/global/components/email-templates`
    - After schema validation, call `sendEmail()` fire-and-forget: `.catch((e) => console.error('[sendContactMessageAction] Email send error:', e))`
    - `to`: `EMAIL_SUPPORT`
    - `replyTo`: the user's submitted `email`
    - `subject`: `Nuevo mensaje de soporte - ${categoryLabel}` — derive label from a local map of category values to Spanish labels
    - `react`: `ContactNotificationEmail({ name, email, category, message })`
    - Return `formatSuccess('sections.contact.form.success', null)` immediately after firing (do not await the email)
  - [x] 3.5 Ensure contact form tests pass
    - Run ONLY the 2-4 tests written in 3.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 3.1 pass
- Schema validates `name` (min 2, required) and `category` (required, enum)
- Contact form UI shows `name`, `email`, `category`, and `message` fields in that order
- Category selector uses shadcn `Select` + `Controller`, no new wrapper component
- Action fires email send as fire-and-forget and always returns success to the user

---

### Group 4: Reply System — Action and Page

#### Task Group 4: Support Reply Feature
**Dependencies:** Task Groups 1 and 2

- [x] 4.0 Complete reply system
  - [x] 4.1 Write 2-4 focused tests for the reply action
    - Test that `sendSupportReplyAction` returns success with valid input
    - Test that it returns a validation error when `replyMessage` is missing or under 10 chars
  - [x] 4.2 Create `send-support-reply.action.ts` at `features/landing/actions/send-support-reply.action.ts`
    - Mark `'use server'` at the top
    - Define an inline yup schema (do not import from a separate schema file):
      - `recipientEmail`: `yup.string().email().required()`
      - `recipientName`: `yup.string().optional()`
      - `category`: `yup.string().optional()`
      - `originalMessage`: `yup.string().required().min(10)`
      - `replyMessage`: `yup.string().required().min(10)`
      - `agentName`: `yup.string().optional()`
    - Wrap in `actionWrapper`
    - Validate input, then fire-and-forget `sendEmail()`:
      - `to`: `recipientEmail`
      - `subject`: `'Re: Tu mensaje a Lanzate'`
      - `react`: `ReplyEmail({ recipientName, category, originalMessage, replyMessage, agentName })`
    - Return `formatSuccess` with a translation key (e.g. `'reply.form.success'`)
  - [x] 4.3 Create `SupportReplyForm` client component at `features/landing/components/support-reply-form.tsx`
    - Mark `'use client'` at the top
    - Props type defined in `features/landing/types/` (not inline) — create `support-reply-form.types.ts` with `SupportReplyFormProps` containing `defaultValues` shaped to the reply schema
    - Uses project `Form` component with `yupResolver` of the reply schema imported from the action file (or duplicate the schema locally — keep it co-located with the form if the action schema is inline)
    - `formAction={sendSupportReplyAction}`
    - `defaultValues` prop passed through to `Form`
    - Fields in order:
      1. `recipientEmail` — `InputField`, `type="email"`, required
      2. `recipientName` — `InputField`, optional
      3. `category` — shadcn `Select` + `Controller`, optional, same category options as the contact form
      4. `originalMessage` — `InputField`, `as="textarea"`, `rows={4}`, required
      5. `replyMessage` — `InputField`, `as="textarea"`, `rows={6}`, required
      6. `agentName` — `InputField`, optional, placeholder `"El equipo de Lanzate"`
    - Spanish hardcoded labels are acceptable (internal tool, no i18n required)
  - [x] 4.4 Create reply page at `app/[locale]/(private)/reply/page.tsx`
    - Server component (no `'use client'` directive)
    - Accept `searchParams` prop typed as `{ data?: string }`
    - Decode `searchParams.data` using `JSON.parse(Buffer.from(dataParam, 'base64url').toString())`
    - Wrap decode in `try/catch`; fall back to empty object `{}` on any error
    - Pass decoded values as `defaultValues` to `<SupportReplyForm />`
    - Page is inside the `(private)` layout group — no additional auth guard needed
    - Simple page layout: page heading + `SupportReplyForm` component
  - [x] 4.5 Ensure reply system tests pass
    - Run ONLY the 2-4 tests written in 4.1
    - Do NOT run the entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 4.1 pass
- `sendSupportReplyAction` validates all fields, sends the `ReplyEmail`, and returns success
- `SupportReplyForm` renders all 6 fields with correct types and fires the reply action
- Reply page correctly decodes base64url search param and pre-fills the form; falls back gracefully on bad/missing data
- Reply page is accessible only to authenticated users via the existing `(private)` layout

---

### Group 5: Test Review and Gap Analysis

#### Task Group 5: Cross-cutting Test Coverage
**Dependencies:** Task Groups 1-4

- [x] 5.0 Review existing tests and fill critical gaps only
  - [x] 5.1 Review all tests written in Task Groups 1-4
    - Review the 2-4 tests from Task 1.1 (email service `replyTo`)
    - Review the 2-4 tests from Task 2.1 (email template rendering)
    - Review the 2-4 tests from Task 3.1 (contact form action)
    - Review the 2-4 tests from Task 4.1 (reply action)
    - Total existing tests: approximately 8-16 tests
  - [x] 5.2 Identify critical gaps for this feature only
    - Verify the end-to-end contact form flow (submit → email fires with correct recipient, `replyTo`, and subject) has coverage
    - Verify the base64url encode/decode round-trip (encode in template, decode in page) has coverage
    - Do NOT assess overall application test coverage
  - [x] 5.3 Write up to 10 additional tests to fill identified gaps
    - Prioritize integration between the action and the email service
    - Prioritize the base64url encode → decode round-trip
    - Skip edge cases, i18n variations, and accessibility tests
  - [x] 5.4 Run all feature-specific tests
    - Run ONLY tests related to this spec's feature
    - Expected total: approximately 18-26 tests
    - Do NOT run the entire application test suite

**Acceptance Criteria:**
- All feature-specific tests pass
- End-to-end contact submission and email dispatch path is covered
- base64url encoding/decoding round-trip is verified
- No more than 10 additional tests added in this group

---

## Execution Order

Recommended implementation sequence:
1. Foundation — Types & Service Extension (Task Group 1) — no dependencies
2. Email Templates (Task Group 2) — depends on Group 1 types
3. Contact Form — Schema, UI & Action (Task Group 3) — depends on Group 1 service & constants; can run in parallel with Group 2
4. Reply System — Action & Page (Task Group 4) — depends on Groups 1 and 2
5. Test Review & Gap Analysis (Task Group 5) — depends on Groups 1-4
