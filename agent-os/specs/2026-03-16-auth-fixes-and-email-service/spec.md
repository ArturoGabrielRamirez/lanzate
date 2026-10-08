# Specification: Auth Fixes and Email Service

## Goal
Fix the email/password login flow and password reset flow so they work end-to-end, and implement a Resend-based email service with four branded email templates triggered from existing server actions.

## User Stories
- As a user, I want to sign in with email and password and be redirected to my dashboard so that I can access the platform reliably
- As a user, I want to reset my password via the email link and have it work correctly so that I can regain access to my account
- As a user, I want to receive branded emails for key milestones (signup, password reset, store creation, first product) so that I feel guided through the platform

## Specific Requirements

**Fix Login Form End-to-End Flow**
- Verify the Form component correctly receives and processes the ServerResponse returned by handleLoginAction via actionWrapper
- Confirm that when response.hasError is true, the Form component rejects the promise so toast.promise displays the error message
- Confirm that on success, the Form component calls router.push("/dashboard") via the successRedirect prop
- Verify the LoginForm passes handleLoginAction as formAction and that the schema import path (schemaFactory) resolves correctly
- Test the full cycle: form submit -> useTransition -> handleLoginAction -> actionWrapper -> supabase.auth.signInWithPassword -> ServerResponse -> toast feedback
- If there is a wiring issue between the action's loginSchema import (from auth.schema) and the form's createLoginSchema import (from schemaFactory), reconcile them to use one consistent source

**Fix Password Reset Token Handling**
- The current /reset-password/update page is a server component that directly renders PasswordResetForm, but Supabase sends the reset token as a URL fragment hash (#access_token=...&type=recovery) which is invisible to SSR
- Create a new client component (e.g., PasswordResetHandler) that mounts on the /reset-password/update page and reads window.location.hash on the client side
- In PasswordResetHandler, parse the hash fragment to extract token parameters, then call supabase.auth.verifyOtp() or setSession() from the browser client to establish the recovery session
- Once the session is established, render the existing PasswordResetForm component; while loading or if no token, show a loading state or error message
- The existing handleResetPasswordAction (which calls supabase.auth.updateUser) should work correctly once the client-side session is set
- Update the /reset-password/update page.tsx to use this new client component instead of rendering PasswordResetForm directly
- Alternative approach: configure Supabase project settings to use PKCE flow so the token arrives as a query parameter (?code=...) readable by SSR, and handle it via the existing /auth/callback route pattern

**Resend Email Service Setup**
- Install resend, @react-email/components, and @react-email/render packages
- Create an email service at features/global/services/email.service.ts following the cross-cutting concern pattern
- The service should export a single sendEmail function that accepts: to, subject, and a React email component
- Initialize Resend with process.env.RESEND_API_KEY; define the from address as a constant (e.g., "Lanzate <noreply@lanzate.app>")
- Add email-related types to features/global/types/ (e.g., SendEmailInput, template props interfaces)

**Welcome Email Template**
- Create features/global/components/email-templates/WelcomeEmail.tsx using @react-email/components
- Template receives the user's email address and displays a welcome message with Lanzate branding
- Trigger in handle-signup.action.ts after the createUserService call succeeds, using fire-and-forget pattern (try/catch, never block the main response)
- Follow the dark theme brand styles from the existing backup email templates

**Password Reset Email Template**
- Create features/global/components/email-templates/PasswordResetEmail.tsx
- Template receives the user's email and displays a message confirming a password reset was requested with basic guidance
- Trigger in handle-reset-password-request.action.ts after the supabase.auth.resetPasswordForEmail call succeeds, using fire-and-forget pattern
- This is a supplementary branded email sent alongside the Supabase-generated reset link email

**Store Created Email Template**
- Create features/global/components/email-templates/StoreCreatedEmail.tsx
- Template receives the user's email and store name, congratulating them on creating their store
- Trigger in create-store.action.ts after the createStoreService call succeeds, before the redirect, using fire-and-forget pattern
- Retrieve the authenticated user's email from the requireAuth context already available in the action

**First Product Email Template**
- Create features/global/components/email-templates/FirstProductEmail.tsx
- Template receives the user's email and product name, congratulating them on their first product
- Trigger in create-product.action.ts only when the newly created product is the user's first product (query product count for the user before or after creation)
- Use fire-and-forget pattern; if the count check fails, skip the email silently

**Non-Blocking Email Pattern**
- All email sends must be wrapped in a try/catch inside the server action, after the main business logic succeeds
- Errors from email sending must be logged with console.error but never thrown or returned to the user
- The email call should not be awaited in a way that blocks the action's response; use a fire-and-forget void promise pattern
- This ensures that email delivery failures never break the core user flows

**Email Template Brand Design**
- All four templates must use the same dark theme: Body bg-black, Container bg-[#1a1a1a], border border-[#2a2a2a], accent color #e56c43
- Include the Lanzate logo (https://lanzate.app/logo.png) and "Lanzate" heading in #e56c43 in the header section of every template
- Use gray-100 for primary text, gray-400 for secondary text, sans-serif font family
- Include a consistent footer with the Lanzate logo, link to lanzate.app, and timestamp
- Follow the exact structural pattern from the backup email-template.tsx and wait-list-welcome-template.tsx

## Visual Design

No visual assets provided. Email templates follow the existing brand design system established in the backup email templates.

## Existing Code to Leverage

**backup/features/global/components/contact-us/email-template.tsx**
- Provides the exact dark theme layout structure: Html > Body (bg-black) > Container (bg-[#1a1a1a]) > Sections
- Demonstrates the use of @react-email/components (Html, Head, Preview, Body, Container, Section, Img, Heading, Text, Hr, Tailwind, Button)
- Shows the Lanzate branded header pattern with logo + heading in #e56c43
- Shows the footer pattern with logo, link to lanzate.app, and date formatting
- Replicate this structure for all four new email templates

**backup/app/api/help/contact/route.ts**
- Shows how to initialize Resend: new Resend(process.env.RESEND_API_KEY)
- Shows how to call resend.emails.send() with from, to, subject, and react component
- Use this pattern in the new email.service.ts but as a reusable function rather than inline in a route

**features/global/components/form/Form.tsx**
- The Form component uses toast.promise with a Promise that rejects when response.hasError is true, which should display error toasts correctly
- The successRedirect triggers router.push; verify this fires after the action resolves
- This is the core wiring to verify for the login fix -- the Form component logic appears correct as-is

**features/auth/actions/handle-login.action.ts and handle-signup.action.ts**
- Both use the actionWrapper + formatSuccess/formatError pattern consistently
- handle-signup.action.ts is where the WelcomeEmail fire-and-forget call should be added after createUserService
- handle-login.action.ts structure confirms the login action returns ServerResponse correctly

**features/stores/actions/create-store.action.ts and features/products/actions/create-product.action.ts**
- create-store.action.ts uses requireAuth to get dbUser, then calls createStoreService; the email should be added after the service call and before the redirect
- create-product.action.ts uses the same requireAuth + service pattern; the first-product email check and send should be added after createProductService

## Out of Scope
- Email change functionality
- Account deletion
- Facebook OAuth integration
- Logs/activity history (handled in a separate branch)
- Email templates beyond the four specified (Welcome, Password Reset, Store Created, First Product)
- Email verification on signup (explicitly excluded per existing auth spec)
- Modifying the Google OAuth callback flow (already working)
- Custom Supabase email templates (using Supabase default for the reset link; branded email is supplementary)
- Retry logic or queuing for failed email sends (fire-and-forget only)
- Unit tests for email templates (out of scope for this spec)
