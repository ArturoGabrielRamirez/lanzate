# Task Breakdown: Facebook Login + Open Graph Meta Tags

## Overview
Total Tasks: 4 task groups, 28 sub-tasks

## Task List

---

### Task Group 1: Auth Constants, Icon, and Server Action
**Dependencies:** None

- [x] 1.0 Complete the Facebook OAuth foundation layer
  - [x] 1.1 Write 2-4 focused tests for the new server action and constants
    - Test that `handleFacebookLoginAction` returns a URL in `payload.url` when Supabase succeeds
    - Test that `handleFacebookLoginAction` returns `hasError: true` when Supabase returns an error
    - Test that `FACEBOOK_OAUTH_PROVIDER` equals `'facebook'`
    - Mock `createClient` and `supabase.auth.signInWithOAuth` — no real network calls
  - [x] 1.2 Add `FACEBOOK_OAUTH_PROVIDER = 'facebook' as const` to `features/auth/constants/oauth.constants.ts`
    - Place directly below `GOOGLE_OAUTH_PROVIDER` following identical comment style
    - No changes to `DEV_BASE_URL` — it is shared
  - [x] 1.3 Add Facebook i18n message keys to `AUTH_OAUTH_UI_MESSAGES` in `features/auth/constants/messages.ts`
    - Add: `FACEBOOK_LOADING`, `FACEBOOK_CONNECTING`, `FACEBOOK_REDIRECTING`, `FACEBOOK_ERROR`, `FACEBOOK_BUTTON`
    - Key namespace: `"auth.oauthUi.facebook*"` (e.g. `"auth.oauthUi.facebookLoading"`)
    - Follow exactly the same `as const` pattern as the existing Google keys
  - [x] 1.4 Create `features/global/components/icons/FacebookLogo.tsx`
    - Named export `FacebookLogo`, single `{ className?: string }` prop
    - Same SVG attributes as `GoogleLogo`: `aria-hidden="true"`, `focusable="false"`, `width="1em"`, `height="1em"`
    - Use the official Facebook `f` mark SVG path with brand blue `#1877F2` fill
    - JSDoc block following the same pattern as `GoogleLogo.tsx`
  - [x] 1.5 Export `FacebookLogo` from `features/global/components/icons/index.ts`
    - Add `export { FacebookLogo } from "@/features/global/components/icons/FacebookLogo";`
    - Place below the existing `GoogleLogo` export
  - [x] 1.6 Create `features/auth/actions/handle-facebook-login.action.ts`
    - Mirror `handle-google-login.action.ts` exactly in structure and error-handling pattern
    - Import `FACEBOOK_OAUTH_PROVIDER` instead of `GOOGLE_OAUTH_PROVIDER`
    - Pass `provider: FACEBOOK_OAUTH_PROVIDER` to `supabase.auth.signInWithOAuth`
    - Redirect URL: `${baseUrl}/auth/callback?locale=${locale}` (same `NEXT_PUBLIC_BASE_URL || DEV_BASE_URL` pattern)
    - Update JSDoc to say "Facebook OAuth Login Server Action"
    - No changes to `app/auth/callback/route.ts` — already handles both providers
  - [x] 1.7 Add `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` to `.env.example`
    - Add comment explaining: feature flag for Facebook login, Facebook app currently in test mode
    - Set value to `false` in the example file
  - [x] 1.8 Ensure Task Group 1 tests pass
    - Run only the tests written in 1.1
    - Verify the action returns a `{ hasError: false, payload: { url: '...' } }` shape on success

**Acceptance Criteria:**
- The 2-4 tests written in 1.1 pass
- `FACEBOOK_OAUTH_PROVIDER` constant is exported and equals `'facebook'`
- `FacebookLogo` is exported from the icons barrel
- `handle-facebook-login.action.ts` uses `actionWrapper`, returns `formatSuccess` with `{ url }`, and throws the same error constants as the Google version
- `.env.example` documents the feature flag

---

### Task Group 2: FacebookAuthButton Component and Login/Signup Page Integration
**Dependencies:** Task Group 1

- [x] 2.0 Complete the Facebook auth button and page placement
  - [x] 2.1 Write 2-4 focused tests for the FacebookAuthButton component
    - Test that the button renders with `FacebookLogo` icon and the button text from `AUTH_OAUTH_UI_MESSAGES.FACEBOOK_BUTTON`
    - Test that when `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` is falsy, the button is wrapped in a `<span>` with `cursor-not-allowed` class and a `title` attribute
    - Test that when `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` is truthy, clicking the button calls `handleFacebookLoginAction`
    - Mock the server action and toast calls
  - [x] 2.2 Create `features/auth/components/FacebookAuthButton.tsx`
    - `"use client"` directive — mirror `GoogleAuthButton.tsx` exactly in structure
    - Read `process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` at render time (client-side env var)
    - When falsy: wrap the entire `<Button>` in `<span className="cursor-not-allowed" title={t('comingSoon')}>` — button itself renders normally but is pointer-events-disabled via the wrapper
    - When truthy: button is fully functional, calls `handleFacebookLoginAction(locale)`
    - Toast sequence: `toast.loading` → action → `toast.dismiss` → `toast.error` or `toast.info` + `window.location.href`
    - Button props: `variant="outline"`, `size="lg"`, `className="w-full"`, `disabled={isPending}`
    - Icon: `<FacebookLogo className="h-5 w-5 mr-2" />`
    - Use `AUTH_OAUTH_UI_MESSAGES.FACEBOOK_*` keys via `useTranslations()`
    - Use `useTransition` for `isPending` state exactly as in `GoogleAuthButton`
    - JSDoc block following `GoogleAuthButton.tsx` style
  - [x] 2.3 Export `FacebookAuthButton` from `features/auth/components/index.ts`
    - Add named export alongside `GoogleAuthButton`
  - [x] 2.4 Add `<FacebookAuthButton locale={locale} />` to `app/[locale]/(public)/login/page.tsx`
    - Place directly below `<GoogleAuthButton locale={locale} />` inside the same `footer` div / `space-y` container
    - Import from `@/features/auth/components`
  - [x] 2.5 Add `<FacebookAuthButton locale={locale} />` to `app/[locale]/(public)/signup/page.tsx`
    - Same placement: directly below `<GoogleAuthButton />` in the social login section
    - Import from `@/features/auth/components`
  - [x] 2.6 Ensure Task Group 2 tests pass
    - Run only the tests written in 2.1
    - Verify disabled-wrapper behavior with and without the feature flag

**Acceptance Criteria:**
- The 2-4 tests written in 2.1 pass
- `FacebookAuthButton` renders disabled (with tooltip) when env var is falsy, functional when truthy
- Button appears on both login and signup pages, directly below Google button
- Toast flow (loading → dismiss → error/redirect) matches `GoogleAuthButton` exactly

---

### Task Group 3: MediaSelectorDialog Multi-Provider Avatars
**Dependencies:** Task Group 1

- [x] 3.0 Complete multi-provider avatar support in MediaSelectorDialog
  - [x] 3.1 Write 2-3 focused tests for the updated MediaSelectorDialog
    - Test that when `oauthAvatars` contains a Google entry, a tile with label "Google" is rendered
    - Test that when `oauthAvatars` contains both Google and Facebook entries, both tiles and both labels render
    - Test that when `oauthAvatars` is undefined or empty, no OAuth group is rendered
  - [x] 3.2 Update `MediaSelectorDialogProps` in `features/profile/types/media-selector.types.ts`
    - Remove `oauthAvatarUrl?: string | null`
    - Add `oauthAvatars?: Array<{ provider: 'google' | 'facebook'; url: string }>`
    - Update the JSDoc comment for the new prop to describe multi-provider support
    - Keep `AvatarSource` type unchanged (`'uploaded' | 'oauth' | 'dicebear'` already covers this)
  - [x] 3.3 Update `features/global/components/media/media-selector-dialog.tsx`
    - Replace the single OAuth avatar tile with a mapped group over `oauthAvatars`
    - For each entry render: a small uppercase provider label (e.g. `"Google"` / `"Facebook"`) and its `SelectableTile`
    - Omit the entire group if `oauthAvatars` is undefined or empty (`oauthAvatars?.length`)
    - Provider label: use a `<p>` or `<span>` with small/muted typography consistent with existing gallery labels
    - Pass `source: 'oauth'` to each tile's selection handler (no change to `AvatarSource`)
  - [x] 3.4 Update `features/profile/components/profile-header-visual.tsx`
    - Replace `oauthAvatarUrl: string | null` state with `oauthAvatars: Array<{ provider: 'google' | 'facebook'; url: string }>` state (init to `[]`)
    - Replace `oauthFetched` boolean state name is unchanged — same lazy-fetch guard pattern
    - In `handleEditAvatar`, after `getCurrentUserAction` resolves, map `result.payload.authUser.identities`:
      - Filter for `identity.provider === 'google' || identity.provider === 'facebook'`
      - Map each to `{ provider: identity.provider as 'google' | 'facebook', url: identity.identity_data?.avatar_url }`
      - Skip entries where `url` is falsy
      - Call `setOauthAvatars(mappedEntries)`
    - Pass `oauthAvatars={oauthAvatars}` (instead of `oauthAvatarUrl`) to `<MediaSelectorDialog />`
  - [x] 3.5 Ensure Task Group 3 tests pass
    - Run only the tests written in 3.1
    - Verify labels and tiles render correctly for each combination

**Acceptance Criteria:**
- The 2-3 tests written in 3.1 pass
- `MediaSelectorDialogProps` no longer has `oauthAvatarUrl`, has `oauthAvatars` array instead
- Dialog renders per-provider label + tile for each entry in `oauthAvatars`
- `profile-header-visual.tsx` maps `authUser.identities` to the new array shape
- No OAuth group renders when `oauthAvatars` is empty

---

### Task Group 4: Connected Accounts UI (Cuentas conectadas)
**Dependencies:** Task Group 1

- [x] 4.0 Complete the Connected Accounts settings section
  - [x] 4.1 Write 2-4 focused tests for the Connected Accounts components and unlink action
    - Test that `ConnectedAccountsView` renders a row for each identity in the list
    - Test that the Unlink button is disabled when unlinking would leave zero login methods (only identity, no email/password)
    - Test that `unlinkIdentityAction` calls `supabase.auth.unlinkIdentity` and returns `{ hasError: false }` on success
    - Test that `unlinkIdentityAction` returns `{ hasError: true }` when Supabase returns an error
  - [x] 4.2 Create `features/auth/actions/unlink-identity.action.ts`
    - `'use server'` directive
    - Accept an `identity` object (Supabase `UserIdentity` type) as parameter
    - Call `supabase.auth.unlinkIdentity(identity)` using the server Supabase client
    - On success: call `revalidatePath('/[locale]/profile/security/password', 'page')` and return `formatSuccess`
    - On error: log the error and throw using the established error constant pattern (add `IDENTITY_UNLINK_FAILED` to `AUTH_ERROR_MESSAGES` if not present)
    - Wrap in `actionWrapper` following the same pattern as other auth actions
  - [x] 4.3 Create `features/auth/components/ConnectedAccountsView.tsx`
    - `"use client"` directive — pure view component, receives identity list via props
    - Define prop types in `features/auth/types/` (e.g. `ConnectedAccountsViewProps`) — no inline types
    - For each identity in the list, render: provider icon (`GoogleLogo` / `FacebookLogo` / email icon), provider display name (`"Google"` / `"Facebook"` / `"Email"`), and an "Unlink" button for non-email providers
    - Unlink guard: disable the Unlink button when `identities.length === 1` OR when the identity being unlinked is the only non-email identity AND there is no `email` identity (mirror the `hasPasswordIdentity` pattern from `SecurityPageContent`)
    - On Unlink click: call `unlinkIdentityAction(identity)`, show toast on error, refresh page on success
    - Use `useTransition` for the pending/loading state on the unlink button
    - Section heading: "Cuentas conectadas" (use i18n key, add to auth translations)
  - [x] 4.4 Create `features/auth/components/ConnectedAccountsContent.tsx`
    - Async server component (no `"use client"`)
    - Call `requireAuth()` to get `authUser`
    - Read `authUser.identities ?? []`
    - Render `<ConnectedAccountsView identities={authUser.identities ?? []} />`
    - Follow the same async server component + view split as `SecurityPageContent` / `SecurityPageView`
  - [x] 4.5 Export both new components from `features/auth/components/index.ts`
    - Add `ConnectedAccountsContent` and `ConnectedAccountsView` exports
  - [x] 4.6 Render `ConnectedAccountsContent` in `app/[locale]/(private)/profile/security/password/page.tsx`
    - Add `<Suspense fallback={...}><ConnectedAccountsContent /></Suspense>` below the existing `<Suspense><SecurityPageContent /></Suspense>` block
    - Use a simple skeleton or `null` as the Suspense fallback consistent with the existing pattern on that page
  - [x] 4.7 Ensure Task Group 4 tests pass
    - Run only the tests written in 4.1
    - Verify the unlink guard disables the button in the zero-login-methods scenario

**Acceptance Criteria:**
- The 2-4 tests written in 4.1 pass
- `ConnectedAccountsContent` and `ConnectedAccountsView` follow the async server + client view split from `SecurityPageContent`
- Unlink button is disabled when it would leave the user with no login method
- `unlinkIdentityAction` uses `actionWrapper`, `revalidatePath`, and returns `ServerResponse`
- Section is visible on `/profile/security/password` page inside a `Suspense` boundary

---

### Task Group 5: Open Graph and Twitter Card Meta Tags
**Dependencies:** None (pure metadata additions, no cross-group dependencies)

- [x] 5.0 Complete OG and Twitter card meta tags for both storefront pages
  - [x] 5.1 Write 2-4 focused tests for the metadata generation functions
    - Test that `generateMetadata` for the store page includes `openGraph.images` when `store.coverImage` exists
    - Test that `generateMetadata` for the store page uses `store.logoUrl` as fallback when `coverImage` is null
    - Test that `generateMetadata` for the store page omits `openGraph.images` when both `coverImage` and `logoUrl` are null
    - Test that `generateMetadata` for the product page includes `openGraph.images` with `width: 1200, height: 630` when `product.images[0]` exists
  - [x] 5.2 Update `generateMetadata` in `app/[locale]/s/[subdomain]/page.tsx`
    - Import `ROOT_DOMAIN` from `@/features/subdomain/constants/domains`
    - Derive `ogImageUrl`: `store.coverImage ?? store.logoUrl ?? null`
    - Extend the existing `openGraph` object (do not replace it):
      - Add `url: \`https://${subdomain}.${ROOT_DOMAIN}\``
      - Add `siteName: store.name`
      - Add `images: [{ url: ogImageUrl, width: 1200, height: 630, alt: store.name }]` only when `ogImageUrl` is non-null; omit `images` key entirely when null
    - Add top-level `twitter` key:
      - `card: 'summary_large_image'`
      - `title: store.name`
      - `description: store.description ?? fallbackDesc`
      - `images: [ogImageUrl]` only when `ogImageUrl` is non-null; omit when null
  - [x] 5.3 Update `generateMetadata` in `app/[locale]/s/[subdomain]/products/[slug]/page.tsx`
    - Import `ROOT_DOMAIN` from `@/features/subdomain/constants/domains`
    - Derive `ogTitle = product.seoTitle || product.name`
    - Derive `ogDescription = product.seoDescription || product.description`
    - Derive `ogImageUrl = product.images?.[0]?.url ?? null`
    - Replace the commented-out `openGraph` block with a live implementation:
      - `title: ogTitle`
      - `description: ogDescription`
      - `type: 'product'`
      - `siteName: product.store?.name`
      - `url: \`https://${subdomain}.${ROOT_DOMAIN}/s/${subdomain}/products/${slug}\``
      - `images: [{ url: ogImageUrl, width: 1200, height: 630, alt: product.name }]` only when `ogImageUrl` is non-null; omit `images` when null
    - Replace the commented-out `twitter` block with a live implementation:
      - `card: 'summary_large_image'`
      - `title: ogTitle`
      - `description: ogDescription`
      - `images: [ogImageUrl]` only when `ogImageUrl` is non-null; omit when null
    - Keep existing `alternates.canonical` and `robots` fields intact — do not remove them
  - [x] 5.4 Ensure Task Group 5 tests pass
    - Run only the tests written in 5.1
    - Verify the image-omission logic for both the `null` and non-null code paths

**Acceptance Criteria:**
- The 2-4 tests written in 5.1 pass
- Store page OG uses `coverImage` → `logoUrl` → no image fallback chain with `width: 1200, height: 630`
- Product page OG uses `product.images[0].url` with `width: 1200, height: 630`
- Both pages have `twitter.card: 'summary_large_image'`
- Both pages have `openGraph.url` and `openGraph.siteName`
- `ROOT_DOMAIN` constant is used for all canonical URL construction
- Existing `alternates.canonical` and `robots` on product page are untouched

---

### Task Group 6: Test Review and Gap Analysis
**Dependencies:** Task Groups 1–5

- [ ] 6.0 Review existing tests and fill critical gaps only
  - [ ] 6.1 Review all tests written across Task Groups 1–5
    - Task Group 1 tests: server action and constants (2-4 tests)
    - Task Group 2 tests: FacebookAuthButton component (2-4 tests)
    - Task Group 3 tests: MediaSelectorDialog multi-provider rendering (2-3 tests)
    - Task Group 4 tests: ConnectedAccountsView and unlink action (2-4 tests)
    - Task Group 5 tests: metadata generation functions (2-4 tests)
    - Estimated total: 10–19 tests written during development
  - [ ] 6.2 Identify critical coverage gaps for this spec's feature scope only
    - Focus on end-to-end user workflows: login with Facebook (disabled state + enabled state), avatar picker showing multiple providers, unlinking an account, OG metadata output
    - Do NOT assess coverage for the broader application — this spec only
    - Prioritize integration gaps over unit-level gaps
  - [ ] 6.3 Write up to 8 additional strategic tests to fill identified critical gaps
    - Maximum 8 new tests — only write what is genuinely missing
    - Candidates (implement only those that are actually missing):
      - Integration: Facebook button appears on login page below Google button
      - Integration: Facebook button appears on signup page below Google button
      - Integration: `ConnectedAccountsContent` renders `ConnectedAccountsView` with identities from `requireAuth`
      - Integration: `profile-header-visual` passes `oauthAvatars` (not `oauthAvatarUrl`) to `MediaSelectorDialog`
    - Skip edge cases, accessibility checks, and performance concerns
  - [ ] 6.4 Run all feature-specific tests
    - Run only tests related to this spec (from groups 1.1, 2.1, 3.1, 4.1, 5.1, and 6.3)
    - Expected total: approximately 18–27 tests maximum
    - Do NOT run the entire application test suite
    - All tests must pass before marking the spec complete

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 18–27 tests total)
- Critical user workflows for this feature are covered
- No more than 8 additional tests added in 6.3
- Zero tests outside this spec's feature scope

---

## Execution Order

Recommended implementation sequence:
1. Auth Constants, Icon, and Server Action (Task Group 1) — foundation for all auth tasks
2. Task Groups 2, 3, and 4 can proceed in parallel after Group 1 completes:
   - FacebookAuthButton + Page Integration (Task Group 2)
   - MediaSelectorDialog Multi-Provider Avatars (Task Group 3)
   - Connected Accounts UI (Task Group 4)
3. Open Graph Meta Tags (Task Group 5) — independent, can run in parallel with Groups 2–4
4. Test Review and Gap Analysis (Task Group 6) — after all other groups are complete

## File Map

| File | Action | Task |
|---|---|---|
| `features/auth/constants/oauth.constants.ts` | Edit | 1.2 |
| `features/auth/constants/messages.ts` | Edit | 1.3 |
| `features/global/components/icons/FacebookLogo.tsx` | Create | 1.4 |
| `features/global/components/icons/index.ts` | Edit | 1.5 |
| `features/auth/actions/handle-facebook-login.action.ts` | Create | 1.6 |
| `.env.example` | Edit | 1.7 |
| `features/auth/components/FacebookAuthButton.tsx` | Create | 2.2 |
| `features/auth/components/index.ts` | Edit | 2.3, 4.5 |
| `app/[locale]/(public)/login/page.tsx` | Edit | 2.4 |
| `app/[locale]/(public)/signup/page.tsx` | Edit | 2.5 |
| `features/profile/types/media-selector.types.ts` | Edit | 3.2 |
| `features/global/components/media/media-selector-dialog.tsx` | Edit | 3.3 |
| `features/profile/components/profile-header-visual.tsx` | Edit | 3.4 |
| `features/auth/actions/unlink-identity.action.ts` | Create | 4.2 |
| `features/auth/types/` (new props type file) | Create | 4.3 |
| `features/auth/components/ConnectedAccountsView.tsx` | Create | 4.3 |
| `features/auth/components/ConnectedAccountsContent.tsx` | Create | 4.4 |
| `app/[locale]/(private)/profile/security/password/page.tsx` | Edit | 4.6 |
| `app/[locale]/s/[subdomain]/page.tsx` | Edit | 5.2 |
| `app/[locale]/s/[subdomain]/products/[slug]/page.tsx` | Edit | 5.3 |
