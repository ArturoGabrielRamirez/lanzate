# Task Breakdown: Legal Pages and Opening Hours Polish

## Overview
Total Tasks: 6 groups, ~38 sub-tasks

## Task List

---

### Quick Win

#### Task Group 1: Opening Hours — Block Save on Overlaps
**Dependencies:** None

- [ ] 1.0 Block the schedule save button when overlaps are detected
  - [ ] 1.1 Write 2 focused tests for the overlap save-block behavior
    - Test: Confirm button is disabled when `draftOverlaps.length > 0`
    - Test: Confirm button is enabled once all overlaps are resolved
  - [ ] 1.2 Edit `features/stores/components/create-branch-form/schedule-edit-dialog.tsx`
    - Find the Confirm button's `disabled` prop (currently `disabled={isTimeInvalid}`)
    - Change to `disabled={isTimeInvalid || draftOverlaps.length > 0}`
    - No changes to `isDismissed` logic — it is only set in `handleSave`/`handleCancel`, which are only reached once overlaps are resolved anyway
    - No new UI components needed — the existing overlap warning banner already provides context
  - [ ] 1.3 Ensure tests pass
    - Run ONLY the 2 tests written in 1.1
    - Verify the button stays disabled while overlap exists and re-enables when the conflict is cleared

**Acceptance Criteria:**
- The 2 tests written in 1.1 pass
- Save/Confirm button is disabled whenever `draftOverlaps.length > 0`
- Existing `isTimeInvalid` guard is preserved alongside the new condition
- No changes to `isDismissed` logic

---

### Database Layer

#### Task Group 2: Schema Changes and Migrations
**Dependencies:** None (can run in parallel with Task Group 1)

- [ ] 2.0 Complete database schema changes
  - [ ] 2.1 Write 3 focused tests for the new models and fields
    - Test: `LegalContent` can be created with each `LegalDocType` (TERMS, PRIVACY, COOKIES)
    - Test: `LegalContent.version` increments correctly on publish
    - Test: `User.termsAcceptedVersion` defaults to 0 for new records
  - [ ] 2.2 Add `LegalDocType` enum and `LegalContent` model to `prisma/schema.prisma`
    - Enum `LegalDocType` with values: `TERMS`, `PRIVACY`, `COOKIES`
    - Model fields: `id` (cuid), `docType` (LegalDocType, unique), `content` (`String @db.Text`), `version` (`Int @default(1)`), `publishedAt` (`DateTime?`), `createdAt` (`DateTime @default(now())`), `updatedAt` (`DateTime @updatedAt`)
    - Table mapping: `@@map("legal_contents")`
    - Add index on `docType`
  - [ ] 2.3 Add `termsAcceptedVersion` field to the existing `User` model in `prisma/schema.prisma`
    - Field: `termsAcceptedVersion Int @default(0) @map("terms_accepted_version")`
  - [ ] 2.4 Create migration `add_legal_content` for the `LegalContent` model and enum
    - Run `bunx prisma migrate dev --name add_legal_content`
    - Review generated SQL before applying
    - **Ask user for approval before executing**
  - [ ] 2.5 Create migration `add_user_terms_accepted_version` for the `User` field
    - Run `bunx prisma migrate dev --name add_user_terms_accepted_version`
    - Review generated SQL before applying
    - **Ask user for approval before executing**
  - [ ] 2.6 Run `bunx prisma generate` after both migrations are applied
  - [ ] 2.7 Create TypeScript types in `features/legal/types/legal-content.ts`
    - Re-export `LegalContent` and `LegalDocType` from `@prisma/client`
    - Add `LegalContentWithMeta` type using `Prisma.LegalContentGetPayload` if needed
    - Add input types: `PublishLegalContentInput`
  - [ ] 2.8 Ensure database layer tests pass
    - Run ONLY the 3 tests written in 2.1

**Acceptance Criteria:**
- The 3 tests written in 2.1 pass
- Both migrations run successfully without errors
- `prisma generate` completes and TypeScript types are available
- `LegalContent` and `LegalDocType` are importable from `@prisma/client`
- `User` model has `termsAcceptedVersion` field

---

### Backend / API Layer

#### Task Group 3: Legal Content Actions, Services, and Data Layer
**Dependencies:** Task Group 2

- [ ] 3.0 Complete the three-layer backend for legal content
  - [ ] 3.1 Write 3 focused tests for the legal content backend
    - Test: `publishLegalContentAction` increments version and sets `publishedAt`
    - Test: `acceptTermsAction` updates `User.termsAcceptedVersion` to the current version
    - Test: `getLegalContentData` returns the correct document by `LegalDocType`
  - [ ] 3.2 Create data layer in `features/legal/data/`
    - `get-legal-content.data.ts` — `getLegalContentData(docType: LegalDocType)` fetches one record by type; returns `null` if not yet seeded
    - `update-legal-content.data.ts` — `updateLegalContentData(docType, content, version)` upserts the record (create on first publish, update on subsequent)
    - `accept-terms.data.ts` — `acceptTermsData(userId, version)` updates `User.termsAcceptedVersion`
    - All files import `prisma` exclusively from `@/features/core`
  - [ ] 3.3 Create service layer in `features/legal/services/`
    - `publish-legal-content.service.ts` — `publishLegalContentService(docType, content)`:
      - Fetches current record to read current `version`
      - Computes `newVersion = (currentVersion ?? 0) + 1`
      - Calls `updateLegalContentData` with incremented version and `publishedAt = new Date()`
    - `accept-terms.service.ts` — `acceptTermsService(userId, version)`: delegates to `acceptTermsData`
    - `get-legal-content.service.ts` — `getLegalContentService(docType)`: delegates to `getLegalContentData`
  - [ ] 3.4 Create action layer in `features/legal/actions/`
    - `publish-legal-content.action.ts` — `publishLegalContentAction(formData)`:
      - Wraps with `actionWrapper` imported from `@/features/core`
      - Validates with Yup schema (`docType` required enum, `content` required string)
      - Calls `publishLegalContentService`
      - Calls `revalidatePath` for the relevant public page and the accept-terms check path
      - Returns `formatSuccess` with Spanish success message
    - `accept-terms.action.ts` — `acceptTermsAction()`:
      - Wraps with `actionWrapper`
      - Calls `requireAuth()` to get current user
      - Fetches current TERMS version via `getLegalContentService`
      - Calls `acceptTermsService(userId, currentVersion)`
      - Redirects to `/dashboard` after success
    - Validation schema in `features/legal/schemas/publish-legal-content.schema.ts`
    - Messages constants in `features/legal/constants/messages.ts`
  - [ ] 3.5 Export public API from `features/legal/index.ts`
  - [ ] 3.6 Ensure backend layer tests pass
    - Run ONLY the 3 tests written in 3.1

**Acceptance Criteria:**
- The 3 tests written in 3.1 pass
- `publishLegalContentAction` increments version, sets `publishedAt`, revalidates paths
- `acceptTermsAction` updates `User.termsAcceptedVersion` and redirects
- All files follow the three-layer pattern: action → service → data
- `prisma` is imported only from `@/features/core`
- `actionWrapper` and `formatSuccess` used consistently

---

### Infrastructure / Routing

#### Task Group 4: Route Constants, i18n Keys, and Footer Links
**Dependencies:** None (can run alongside Task Groups 1–3)

- [ ] 4.0 Add route constants, translation keys, and footer links
  - [ ] 4.1 Add legal route constants to `features/layout/constants/routes.ts`
    - `LAYOUT_TERMS_ROUTE` — `/terms-and-conditions`
    - `LAYOUT_PRIVACY_ROUTE` — `/privacy-policy`
    - `LAYOUT_COOKIES_ROUTE` — `/cookies`
    - Follow the existing constant naming and value pattern in that file
  - [ ] 4.2 Add translation keys to `messages/es.json`
    - Under `nav`: add `"terms"`, `"privacy"`, `"cookies"` with Spanish label values
    - Add full `"cookie"` namespace with all keys used by the cookie banner:
      `title`, `message`, `seeOur`, `privacyPolicy`, `and`, `termsAndConditions`, `close`, `acceptText`, `customizeText`, `cancel`, `savePreferences`
      and four `preferences.*` sub-keys: `necessary`, `functional`, `analytics`, `marketing`
      (copy Spanish strings from the backup component comments/copy)
  - [ ] 4.3 Add stub keys to `messages/en.json`
    - Under `nav`: `"terms": ""`, `"privacy": ""`, `"cookies": ""`
    - Under `"cookie"`: same keys as `es.json` but with empty string values
  - [ ] 4.4 Add three legal links to `features/layout/components/landing-footer.tsx`
    - Import the three new route constants from `features/layout/constants/routes.ts`
    - Add `Link` elements for Terms, Privacy, and Cookies using `t('nav.terms')` etc.
    - Follow the existing `Link` + `getTranslations` pattern already used in the footer
    - No structural changes to the footer component — only additional `Link` items

**Acceptance Criteria:**
- Route constants are exported and importable from `features/layout/constants/routes.ts`
- `messages/es.json` has full `nav.terms/privacy/cookies` and complete `cookie.*` namespace
- `messages/en.json` has matching stub keys
- Footer renders three new legal links that resolve to the correct paths

---

### Frontend Components

#### Task Group 5: Legal Pages, Admin Edit UI, and Cookie Banner
**Dependencies:** Task Groups 2, 3, 4

- [ ] 5.0 Complete all frontend components for the legal feature
  - [ ] 5.1 Write 3 focused tests for frontend components
    - Test: Terms page renders the table-of-contents sidebar and section headings
    - Test: Admin legal edit page shows `notFound` for non-agent users
    - Test: Cookie banner renders and toggling preferences stores state in `localStorage`
  - [ ] 5.2 Create the three public legal pages
    - `app/[locale]/(public)/terms-and-conditions/page.tsx`
    - `app/[locale]/(public)/privacy-policy/page.tsx`
    - `app/[locale]/(public)/cookies/page.tsx`
    - Each page is an async Server Component that calls `getLegalContentService(LegalDocType.TERMS)` etc. to fetch the stored content; falls back to empty state if not yet published
    - Use the two-column layout from the backup drafts: sticky sidebar table-of-contents on the left (desktop only) + scrollable content area on the right
    - Outer wrapper: `container mx-auto px-4 pt-20 md:pt-24` matching existing public page conventions
    - Replace raw `next/link` with `Link` from `@/i18n/navigation`
    - Use `Title`, `Text`, and `Typography` from existing global components for headings/body
    - Port full Spanish content from backup pages; in Terms section 5 (Compras y Pago), update MercadoPago references to note "próximamente" instead of listing it as active
    - Props types in `features/legal/types/legal-content.ts`
  - [ ] 5.3 Create the admin legal edit page
    - `app/[locale]/(private)/legal/page.tsx` — async Server Component
    - Auth guard: `requireAuth()` then `if (!LANZATE_AGENTS.includes(dbUser.email)) notFound()`
    - Import `LANZATE_AGENTS` from `features/layout/constants/lanzate-agents.ts` — no modification to the whitelist file
    - Replicate the reply page two-column layout:
      - Left column: `<select>` or `<Tabs>` to choose document (TERMS / PRIVACY / COOKIES), a `<Textarea>` for content, and a Publish button wired to `publishLegalContentAction`
      - Right column: `BaseSurface` info panel with `GlowOrbs`, `Title`, `Text`, and `Typography` — same visual pattern as the reply page info panel
    - The publish form is a Client Component (needs `useTransition` + toast feedback); page shell is Server Component
    - Create `features/legal/components/legal-edit-form.tsx` as the client form component
    - Props types for the form component in `features/legal/types/legal-content.ts`
  - [ ] 5.4 Port and wire the cookie consent banner
    - Port `backup/features/shadcn/components/ui/cookie-banner-1.tsx` to `features/global/components/cookie-banner/cookie-banner.tsx`
    - Fix the `cn` import: change from `@/lib/lib/utils` to `@/features/shadcn/utils/cn`
    - Move the inner `PrefRow` function out of the component body into the same file as a named function declaration (not an arrow function or inline closure — project convention: functions, not classes or nested closures)
    - Props types for `CookiePanelProps` in `features/global/components/cookie-banner/cookie-banner.types.ts` (or nearest `types/` directory)
    - Wire `CookieBanner` into `app/[locale]/(public)/layout.tsx` after the footer
    - Pass `privacyHref={LAYOUT_PRIVACY_ROUTE}` and `termsHref={LAYOUT_TERMS_ROUTE}` using the new route constants
    - Mark as `"use client"` since it uses `localStorage` and `useState`
  - [ ] 5.5 Ensure frontend tests pass
    - Run ONLY the 3 tests written in 5.1

**Acceptance Criteria:**
- The 3 tests written in 5.1 pass
- All three public legal pages render with sidebar + content layout and correct Spanish copy
- Terms page Section 5 references MercadoPago as "próximamente"
- Admin page returns 404 for non-agent users and shows the edit form for agents
- Cookie banner appears on public pages, stores preferences in `localStorage`, links to privacy and terms pages
- `PrefRow` is a named function declaration at file scope
- `cn` import resolves correctly in the ported cookie banner

---

### Auth / Session Flow

#### Task Group 6: Re-acceptance Interstitial and Private Layout Gate
**Dependencies:** Task Groups 2, 3, 5

- [ ] 6.0 Implement the re-acceptance flow for updated terms
  - [ ] 6.1 Write 2 focused tests for the re-acceptance gate
    - Test: Private layout redirects to `/accept-terms` when `dbUser.termsAcceptedVersion` is lower than the current published TERMS version
    - Test: Private layout does NOT redirect when the user is already on the `/accept-terms` route (prevent redirect loop)
  - [ ] 6.2 Update `app/[locale]/(private)/layout.tsx`
    - After `requireAuth()` succeeds, call `getLegalContentService(LegalDocType.TERMS)` to get the current published version
    - If `legalContent?.version` exists and `dbUser.termsAcceptedVersion < legalContent.version`, redirect to `/(private)/accept-terms`
    - Guard against redirect loop: skip the check if `pathname` includes `/accept-terms`
    - This is a Server Component — use `redirect()` from `next/navigation`
  - [ ] 6.3 Create the accept-terms interstitial page
    - `app/[locale]/(private)/accept-terms/page.tsx` — async Server Component
    - Calls `requireAuth()` and fetches current TERMS content via `getLegalContentService`
    - Renders the current terms text in a readable layout
    - Includes a single "Acepto los términos y condiciones" button that is a Client Component wired to `acceptTermsAction`
    - After `acceptTermsAction` succeeds, the action redirects to `/dashboard`
    - Create `features/legal/components/accept-terms-button.tsx` as the client button component
    - Props types in `features/legal/types/legal-content.ts`
  - [ ] 6.4 Ensure re-acceptance flow tests pass
    - Run ONLY the 2 tests written in 6.1

**Acceptance Criteria:**
- The 2 tests written in 6.1 pass
- Authenticated users with a stale `termsAcceptedVersion` are redirected to `/accept-terms` before reaching any private page
- The redirect does not loop — `/accept-terms` itself is excluded from the check
- Accepting terms updates `User.termsAcceptedVersion` and lands the user at `/dashboard`
- Users whose accepted version matches the current published version pass through with no interruption

---

### Testing

#### Task Group 7: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–6

- [ ] 7.0 Review existing tests and fill critical gaps only
  - [ ] 7.1 Review all tests written in Task Groups 1–6
    - Task 1.1 — 2 tests (overlap save-block)
    - Task 2.1 — 3 tests (schema and model behavior)
    - Task 3.1 — 3 tests (actions/services/data layer)
    - Task 5.1 — 3 tests (frontend pages and cookie banner)
    - Task 6.1 — 2 tests (re-acceptance gate)
    - Total existing: 13 tests
  - [ ] 7.2 Analyze critical gaps for this feature only
    - Identify any uncovered end-to-end workflow: visitor reads legal page → admin publishes new terms → user gets gated → user accepts → user proceeds
    - Check if the footer link rendering and route constant resolution have coverage
    - Do NOT assess overall application test coverage
  - [ ] 7.3 Write up to 10 additional strategic tests (only if gaps exist)
    - Prioritize integration points over isolated unit coverage
    - Examples of valid additions: full publish → gate → accept flow, footer renders all three legal links, cookie banner preference persistence across page loads
    - Skip edge cases and validation-only paths
  - [ ] 7.4 Run all feature-specific tests
    - Run ONLY the tests from this spec (13 original + up to 10 new = max ~23 tests)
    - Do NOT run the entire test suite

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 13–23 tests total)
- End-to-end flow from footer link → public page → admin publish → re-acceptance gate → accept is covered
- No more than 10 additional tests added in gap analysis
- Test scope is strictly limited to this spec's features

---

## Execution Order

Recommended implementation sequence:

1. **Task Group 1** — Opening Hours save-block (self-contained quick win, no dependencies)
2. **Task Group 2** — Database schema and migrations (foundation for all legal features)
3. **Task Group 4** — Route constants, i18n keys, footer links (no DB dependency, can run in parallel with Group 2)
4. **Task Group 3** — Backend actions/services/data (depends on Group 2)
5. **Task Group 5** — Frontend pages, admin UI, cookie banner (depends on Groups 2, 3, 4)
6. **Task Group 6** — Re-acceptance interstitial and layout gate (depends on Groups 2, 3, 5)
7. **Task Group 7** — Test review and gap analysis (depends on all previous groups)

Task Groups 1 and 4 can be worked in parallel with Task Group 2 since they have no database dependency.
