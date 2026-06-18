# Spec Requirements: legal-pages-and-opening-hours-polish

## Initial Description

Two-area polish spec:

1. **Legal pages** — Create static public pages for terms & conditions, privacy policy, and cookies policy, accessible from the landing footer.

2. **Opening hours polish** — Two deferred UX improvements:
   - Copy schedule button: let users copy a schedule's days/times to other days.
   - Block save when overlaps exist: prevent confirming a schedule edit when conflicts are detected.

---

## Requirements Discussion

### First Round Questions

**Q1:** Is the legal page content static (hardcoded) or editable via an admin interface?
**Answer:** Editable via an admin-protected section, similar to the "asistencia" (support/assistance) system already built in this project. Only two specific accounts (Horacio's and the owner's email) can access the edit interface. When terms & conditions are updated, users need to re-accept/re-validate.

**Q2:** What should the layout of the legal pages look like?
**Answer:** Imitate the asistencia layout — adapts to the page content but is its own thing. The asistencia system had a way to respond from the Lanzate page itself or be redirected from email. Investigate the existing asistencia implementation and model the legal pages similarly where appropriate.

**Q3:** Should legal page links be added to the footer, and should a cookie consent popup be implemented?
**Answer:** Add all 3 legal links to the footer. For cookie consent popup: implement it if it doesn't create too much conflict in this branch, otherwise mark as "coming soon" or defer to next branch.

**Q4:** Is the content for the legal pages available?
**Answer:** Yes — there are drafts in the backup folder for terms & conditions, FAQ, and cookies. There's also a cookie consent popup in backup (the typical "accept all / only necessary" modal). Use those as base but update for current features. Note: MercadoPago is not implemented yet but will be added later, so legal text should account for that.

**Q5:** Should legal pages support multiple languages?
**Answer:** Spanish only for now. English translation comes later once the legal texts are stable.

**Q6:** For opening hours — should save be blocked when overlaps exist, or should it just warn?
**Answer:** Choose the best UX — spec-shaper decides.

**Q7:** Should the copy-schedule feature be in scope?
**Answer:** REMOVED from scope. The user confirms they had previously decided copy schedule was unnecessary and added confusion. Drop this feature entirely.

**Q8:** Is anything explicitly out of scope?
**Answer:** Nothing is out of scope — include everything discussed (legal pages with admin edit, re-acceptance flow, cookie consent popup, overlap save blocking).

### Existing Code to Reference

**Similar Features Identified:**

- Feature: Reply/Support Page (admin-only internal tool) — Path: `app/[locale]/(private)/reply/page.tsx`
  - Pattern to replicate: `requireAuth()` + `LANZATE_AGENTS.includes(dbUser.email)` whitelist check, then `notFound()` for non-agents
  - The whitelist lives at `features/layout/constants/lanzate-agents.ts` — currently contains `jiamafox@gmail.com` (owner) and `horacio.estevez@gmail.com` (Horacio). The legal admin edit pages should use the same whitelist.

- Feature: Contact Support Action + Form — Paths: `features/landing/actions/send-support-reply.action.ts`, `features/landing/components/support-reply-form.tsx`
  - Demonstrates the `actionWrapper` + `formatSuccess` pattern, yup validation, `Form` component usage

- Feature: Landing Footer — Path: `features/layout/components/landing-footer.tsx`
  - Currently has 3 links (Home, Access, More Info). Legal links (Terms, Privacy, Cookies) must be added here. The footer is a server component using `next-intl/server`.

- Feature: Schedule Edit Dialog (opening hours) — Path: `features/stores/components/create-branch-form/schedule-edit-dialog.tsx`
  - Already detects overlaps via `detectOverlaps()` and shows a warning banner. Currently the Save button is only disabled when `isTimeInvalid` (open === close). The overlap save-block must be added here.

- Feature: Schedule Card — Path: `features/stores/components/create-branch-form/schedule-card.tsx`
  - Displays the overlap warning badge. No changes needed for save-blocking (that lives in the dialog).

- Feature: Opening Hours Utils — Path: `features/stores/utils/opening-hours.utils.ts`
  - Contains `detectOverlaps()`. No changes needed here.

- Feature: Public route group layout — Path: `app/[locale]/(public)/layout.tsx`
  - Legal pages go under `app/[locale]/(public)/` so they inherit the public layout (LandingHeader + LandingFooter) automatically.

- Feature: Backup legal page drafts — Paths:
  - `backup/app/[locale]/(public)/terms-and-conditions/page.tsx` — Full Spanish terms & conditions content (27 sections), uses sticky sidebar index + main content layout
  - `backup/app/[locale]/(public)/privacy-policy/page.tsx` — Full Spanish privacy policy (14 sections), same layout
  - `backup/app/[locale]/(public)/cookies/page.tsx` — Full Spanish cookies policy (12 sections), same layout
  - Content is complete and well-structured. Needs update to remove references to MercadoPago as "currently available" (note it as "coming soon").

- Feature: Backup cookie consent panel — Path: `backup/features/shadcn/components/ui/cookie-banner-1.tsx`
  - Full component: fixed bottom-right card, accept-all button + expand for granular preferences (necessary/functional/analytics/marketing), stores state in `localStorage`, uses `next-intl` `useTranslations("cookie")`, links to privacy policy and terms. Has `animate-in`/`animate-out` transitions.

- Feature: Layout routes constants — Path: `features/layout/constants/routes.ts`
  - Legal page routes should be added here following existing pattern.

- Feature: Backup FAQ section — Path: `backup/features/landing/components/faq-section.tsx`
  - FAQ is in the backup as a landing page section using Accordion from shadcn. The user mentioned FAQ drafts exist. However, FAQ was not explicitly requested as a standalone page — treat as a landing section addition (deferred decision for spec-writer).

---

### Follow-up Questions

None required — all necessary context gathered from codebase investigation.

---

## Visual Assets

### Files Provided
No visual assets provided.

### Visual Insights
Not applicable.

---

## Requirements Summary

### Functional Requirements

**Area 1: Legal Pages**

1. Three new public pages under `app/[locale]/(public)/`:
   - `/terms-and-conditions` — Términos y Condiciones (27 sections from backup draft)
   - `/privacy-policy` — Política de Privacidad (14 sections from backup draft)
   - `/cookies` — Política de Cookies (12 sections from backup draft)

2. All three pages use the existing public layout (inherits LandingHeader + LandingFooter) and follow the two-column layout pattern from the backup: sticky sidebar table-of-contents on desktop (left) + scrollable content (right). The `container mx-auto px-4 pt-20 md:pt-24` outer wrapper from backup matches the public page convention.

3. Content is Spanish-only. Content comes from backup drafts — needs review to neutralize MercadoPago references (mark as "próximamente" instead of listing it as active). All other content can be ported as-is with current project's styling tokens (primary color, accent/card surfaces, font classes already used in backup).

4. **Admin edit interface** — A restricted edit page at `app/[locale]/(private)/legal/` (or similar) accessible only to accounts in `LANZATE_AGENTS` whitelist (`features/layout/constants/lanzate-agents.ts`). This mirrors the pattern from the reply page (`requireAuth()` + whitelist check + `notFound()` for others). The edit interface allows Horacio and the owner to update the legal text for each of the three documents.

5. **Legal content storage** — Legal content must be stored in the database (not hardcoded) so agents can edit it. A new Prisma model `LegalContent` (or similar) is needed with fields for: document type (terms/privacy/cookies), content (rich text or structured JSON), version number, and `updatedAt`. Migration required.

6. **Re-acceptance flow** — When terms & conditions are updated (new version published), existing authenticated users must be prompted to re-accept before continuing. This requires:
   - A `termsAcceptedVersion` (or `legalVersion`) field on the `User` model tracking which version each user has accepted
   - A check in the private layout (or middleware) comparing the user's accepted version against the current published version
   - If versions differ, redirect or block with an interstitial re-acceptance modal/page before allowing dashboard access

7. **Footer links** — Add Terms, Privacy, and Cookies links to `features/layout/components/landing-footer.tsx`. The footer currently has 3 nav links; legal links should be added, likely as a second row or additional items following the existing `Link` pattern. i18n translation keys needed in `messages/es.json` (and `messages/en.json` as stubs).

8. **Cookie consent banner** — Port `backup/features/shadcn/components/ui/cookie-banner-1.tsx` to the project (place in `features/global/components/` or the shadcn components folder). Wire it into the public layout or root layout so it appears site-wide for first-time visitors. Uses `localStorage` for persistence. Requires `cookie` namespace in `messages/es.json`. If conflict risk is too high for this branch, add a "coming soon" placeholder instead and defer to next branch — spec-writer decides based on integration complexity.

**Area 2: Opening Hours Polish — Block Save on Overlaps**

9. In `features/stores/components/create-branch-form/schedule-edit-dialog.tsx`, the Save/Confirm button is currently disabled only when `isTimeInvalid` (open time equals close time). Extend the disabled condition to also block save when `draftOverlaps.length > 0` (overlap exists) AND `!isDismissed`. The overlap warning banner already exists and provides context — no new UI needed, just gate the button. This is the cleanest UX: user must resolve the overlap (adjust times or days) before confirming.

10. Note: `isDismissed` state (which resets conflict highlights on save/cancel) must not interfere with the new block — the save should be blocked whenever a live overlap exists, not after dismissal. Review the `isDismissed` logic carefully: it is currently only set to `true` inside `handleSave` and `handleCancel`. Since we are blocking save, `isDismissed` in `handleSave` will only be reached when overlaps are resolved anyway. No changes to `isDismissed` logic needed beyond the button `disabled` condition update.

### Reusability Opportunities

- `LANZATE_AGENTS` whitelist at `features/layout/constants/lanzate-agents.ts` — reuse as-is for legal admin access control (same two emails: owner + Horacio)
- `requireAuth()` utility at `features/auth/utils` — same pattern as reply page for the legal admin page
- `detectOverlaps()` at `features/stores/utils/opening-hours.utils.ts` — already called in the dialog, just gate the button with the result
- Backup legal page content — port and style-adapt; no need to write from scratch
- `backup/features/shadcn/components/ui/cookie-banner-1.tsx` — port directly with minor i18n wiring
- `BaseSurface`, `Title`, `Text`, `Typography` — same components used in reply page for the legal admin UI
- Public layout route group — legal pages automatically inherit header/footer by being placed under `(public)/`
- `features/layout/constants/routes.ts` — add legal route constants following existing pattern

### Scope Boundaries

**In Scope:**
- Three public legal pages: terms-and-conditions, privacy-policy, cookies
- Admin edit interface for legal content (restricted to LANZATE_AGENTS whitelist)
- Database model for legal content storage + Prisma migration
- User re-acceptance flow when terms version changes (User model field + check in private layout/middleware)
- Footer update: add three legal page links
- Cookie consent banner (implement if low-conflict, defer if not)
- Opening hours: block Save button in ScheduleEditDialog when overlaps are present

**Out of Scope:**
- Copy-schedule feature (explicitly removed by user — was previously deferred, now permanently dropped)
- English translations of legal content (Spanish only; English stubs in en.json are fine)
- FAQ as a standalone public page (backup has the section but it was not requested — defer)
- Wheel-picker improvements or other opening hours UX beyond the save-block
- Any GDPR/cookie tracking actual implementation (cookie banner is UI only — localStorage state, no actual cookie tracking logic)
- Per-user customizable notification for terms updates (email notification of new terms is out of scope — just gate on login/dashboard access)

### Technical Considerations

- **Auth pattern for admin pages**: `requireAuth()` returns `{ dbUser }` — check `LANZATE_AGENTS.includes(dbUser.email)` and call `notFound()` for others. Exact pattern from `app/[locale]/(private)/reply/page.tsx`.
- **Database**: `User` model needs a new field (`termsAcceptedVersion Int? @default(0) @map("terms_accepted_version")`). New `LegalContent` model needed. Two migrations required (one for LegalContent model, one for User field addition).
- **Legal content editing UI**: Should match the reply page aesthetic — left panel with the editor, right panel with a guide/preview. Use existing `BaseSurface`, `Title`, `Text`, `GlowOrbs` pattern. Textarea or rich text for content editing. Actions for publish/save. `actionWrapper` + `formatSuccess` pattern.
- **Cookie banner i18n**: The backup banner uses `useTranslations("cookie")` — add a `"cookie"` namespace to both `messages/es.json` and `messages/en.json`. Keys: `title`, `message`, `seeOur`, `privacyPolicy`, `and`, `termsAndConditions`, `close`, `acceptText`, `customizeText`, `cancel`, `savePreferences`, and the four `preferences.*` sub-keys from the backup.
- **Footer links**: The footer is a server component. Add translation keys under `nav` (e.g. `nav.terms`, `nav.privacy`, `nav.cookies`) and route constants under `features/layout/constants/routes.ts`.
- **Opening hours save-block**: Single-line change to the `disabled` prop of the Confirm button in `schedule-edit-dialog.tsx`. Current: `disabled={isTimeInvalid}`. New: `disabled={isTimeInvalid || (!isDismissed && draftOverlaps.length > 0)}`.
- **MercadoPago in legal text**: In the Terms & Conditions section 5 (Compras y Pago), MercadoPago is listed as an active payment method. Update to note it as "próximamente" or move it to a separate note, since it is not yet implemented.
- **Public page path conventions**: Existing public pages use `container mx-auto px-4` plus varying top padding. Legal pages from backup use `pt-20 md:pt-24` — match this.
- **No i18n for legal content body**: The legal text body is stored in the database (Spanish only). It does not go through the i18n message system. Only UI chrome labels (page title metadata, footer link labels, cookie banner strings) need translation keys.
