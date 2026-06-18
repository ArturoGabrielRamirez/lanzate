# Specification: Legal Pages and Opening Hours Polish

## Goal

Add three public legal pages (terms, privacy, cookies) with an admin edit interface and user re-acceptance flow, wire a cookie consent banner into the public layout, and block the schedule save button in the opening hours dialog when overlaps are detected.

## User Stories

- As a visitor, I want to read the terms & conditions, privacy policy, and cookies policy from the footer so that I understand how Lanzate handles my data.
- As a Lanzate agent (Horacio or the owner), I want to edit the legal document content from a protected admin page so that the published legal text stays up to date.
- As an authenticated user, I want to be prompted to re-accept the terms whenever they are updated so that I give informed consent before continuing to use the dashboard.

## Specific Requirements

**Three public legal pages**
- Create `app/[locale]/(public)/terms-and-conditions/page.tsx`, `privacy-policy/page.tsx`, and `cookies/page.tsx`; they automatically inherit `LandingHeader` + `LandingFooter` via the existing `(public)/layout.tsx`
- Use the two-column layout from the backup pages: sticky sidebar table-of-contents on desktop (left) + scrollable content area (right); outer wrapper is `container mx-auto px-4 pt-20 md:pt-24` matching public page conventions
- Port the full Spanish content from the three backup draft pages; update Section 5 of T&C (Compras y Pago) to mark MercadoPago as "próximamente" instead of an active payment method — all other backup content can be ported as-is
- Add route constants `LAYOUT_TERMS_ROUTE`, `LAYOUT_PRIVACY_ROUTE`, `LAYOUT_COOKIES_ROUTE` to `features/layout/constants/routes.ts` following the existing pattern

**Footer links**
- Add three legal links to `features/layout/components/landing-footer.tsx` following the existing `Link` + `t('nav.*')` pattern
- Add translation keys `nav.terms`, `nav.privacy`, and `nav.cookies` to `messages/es.json`; add empty string stubs to `messages/en.json`
- The footer is already a server component using `next-intl/server` — no structural changes needed, just additional `Link` items

**LegalContent database model**
- Add a new `LegalContent` Prisma model with fields: `id` (cuid), `docType` (enum: TERMS / PRIVACY / COOKIES), `content` (`String @db.Text`), `version` (`Int @default(1)`), `publishedAt` (`DateTime?`), `createdAt`, `updatedAt`; table mapped to `"legal_contents"`
- Add a `LegalDocType` enum to the schema; create a Prisma migration named `add_legal_content`
- Add a `termsAcceptedVersion` field (`Int @default(0) @map("terms_accepted_version")`) to the existing `User` model; create a separate migration named `add_user_terms_accepted_version`
- Import `prisma` exclusively from `@/features/core` as per project standards; run `prisma generate` after schema changes

**Admin legal edit interface**
- Create `app/[locale]/(private)/legal/page.tsx` restricted to `LANZATE_AGENTS` — use the exact auth pattern from the reply page: `requireAuth()` then `if (!LANZATE_AGENTS.includes(dbUser.email)) notFound()`
- Replicate the reply page two-column layout: left column has a selector for which document to edit (terms / privacy / cookies) + a textarea for the content + a Publish button; right column is a `BaseSurface` info panel with `GlowOrbs`, using `Title`, `Text`, and `Typography` components
- On publish: increment the `version` field, set `publishedAt = now()` in a server action using `actionWrapper` + `formatSuccess`; for T&C specifically, revalidate the path that the re-acceptance check reads
- Follow the three-layer pattern: action → service (`publishLegalContentService`) → data (`updateLegalContentData`)

**User re-acceptance flow for terms**
- In `app/[locale]/(private)/layout.tsx`, after `requireAuth()` succeeds, fetch the current published T&C version from `LegalContent` and compare it to `dbUser.termsAcceptedVersion`
- If the user's accepted version is lower than the current published version, redirect to a dedicated interstitial page at `app/[locale]/(private)/accept-terms/page.tsx` (or similar path) before rendering dashboard content
- The interstitial page shows the updated terms text and a single "Acepto" button that triggers a server action to update `User.termsAcceptedVersion` to the current version, then redirects to `/dashboard`
- The check and redirect must not apply to the `/accept-terms` route itself (prevent redirect loop)

**Cookie consent banner**
- Port `backup/features/shadcn/components/ui/cookie-banner-1.tsx` to `features/global/components/cookie-banner/cookie-banner.tsx`, updating the `cn` import path from `@/lib/lib/utils` to `@/features/shadcn/utils/cn`
- Move the inner `PrefRow` function out of the component body into the same file as a named function declaration (follows project conventions — functions, not classes or nested closures)
- Add the `"cookie"` i18n namespace to `messages/es.json` with all keys used by the backup: `title`, `message`, `seeOur`, `privacyPolicy`, `and`, `termsAndConditions`, `close`, `acceptText`, `customizeText`, `cancel`, `savePreferences`, and the four `preferences.*` sub-keys; add stubs in `messages/en.json`
- Wire `CookiePanel` into `app/[locale]/(public)/layout.tsx` as a client component rendered after the footer; pass `privacyHref` and `termsHref` using the new route constants

**Opening hours — block save on overlaps**
- In `features/stores/components/create-branch-form/schedule-edit-dialog.tsx`, extend the Confirm button's `disabled` condition from `disabled={isTimeInvalid}` to `disabled={isTimeInvalid || draftOverlaps.length > 0}`
- The existing overlap warning banner already provides context; no new UI needed
- The `isDismissed` flag is set only inside `handleSave` and `handleCancel`; since save is now blocked while overlaps exist, `isDismissed` flow in `handleSave` is only reached after the user resolves the conflict — no changes to `isDismissed` logic are needed

## Existing Code to Leverage

**`app/[locale]/(private)/reply/page.tsx` — agent-only page pattern**
- Exact auth pattern to replicate for legal admin: `requireAuth()` + `LANZATE_AGENTS.includes(dbUser.email)` + `notFound()` for others
- Two-column layout with `BaseSurface`, `GlowOrbs`, `Title`, `Text`, `Typography` on the right info panel — copy this layout structure for the legal edit page

**`features/layout/constants/lanzate-agents.ts` — whitelist**
- Already contains the two authorized emails; import `LANZATE_AGENTS` directly into the legal admin page without modification

**`features/layout/components/landing-footer.tsx` — server component footer**
- Existing `Link` + `getTranslations` pattern to follow when adding the three legal links; the footer layout uses `ContainerInner` with two flex sections

**`features/stores/components/create-branch-form/schedule-edit-dialog.tsx` — dialog**
- `draftOverlaps` is already computed via `detectOverlaps()` on line ~151; the Confirm button's `disabled` prop on line ~383 only needs the additional `|| draftOverlaps.length > 0` condition

**`backup/features/shadcn/components/ui/cookie-banner-1.tsx` — cookie banner**
- Full implementation ready to port; only the `cn` import path and the `PrefRow` function placement need adjustment; `privacyHref` and `termsHref` props already exist on `CookiePanelProps`

**`backup/app/[locale]/(public)/terms-and-conditions/page.tsx` (and privacy-policy, cookies)**
- Complete Spanish content and two-column sticky-sidebar layout ready to adapt; replace raw `Link` from `next/link` and bare `className` strings with the project's `Link` from `@/i18n/navigation` and existing typography/design tokens

## Out of Scope

- Copy-schedule feature — permanently removed, must not be built
- English translations of legal document body text — only UI chrome labels get translation keys
- FAQ as a standalone public page — backup has the section but it was not requested
- GDPR/cookie actual tracking implementation — cookie banner is purely UI (localStorage state only)
- Email notification to users when terms are updated — only the dashboard gate is required
- Wheel-picker or any other opening hours UX improvements beyond the save-block
- MercadoPago integration — must only be referenced as "próximamente" in the legal text
- Any admin functionality beyond editing and publishing legal content (e.g. version history UI, diff view)
