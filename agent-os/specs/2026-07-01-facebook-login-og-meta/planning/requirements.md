# Spec Requirements: Facebook Login + Open Graph Meta Tags

## Initial Description

Facebook Login (OAuth con Supabase, account linking multi-provider, avatars de todas las redes conectadas) + Open Graph meta tags para storefront (tienda y producto). Facebook app actualmente en modo test — necesitamos un mecanismo para mostrar el botón como 'próximamente' o avisar al usuario si no es cuenta de test, controlado por env var o feature flag.

## Requirements Discussion

### First Round Questions

**Q1:** When `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED=false`, should the Facebook button render as disabled/greyed out with a "coming soon" tooltip (following the existing `cursor-not-allowed` pattern already used in the login page for the help link), or should it be completely hidden from the DOM?

**Answer:** Show as visible but disabled with a "próximamente" (coming soon) tooltip, controlled by `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` env var. The goal is to signal the feature is coming so users know it will be available.

**Q2:** For multi-provider avatars in `MediaSelectorDialog`, the current prop is a single `oauthAvatarUrl?: string | null`. With both Google and Facebook connected, a user could have two OAuth avatars. Should we change the prop to `oauthAvatars?: Array<{ provider: 'google' | 'facebook'; url: string }>` and show each with a provider label, or just flatten them into a single unlabeled grid row?

**Answer:** Show each OAuth avatar with a provider label ("Google", "Facebook") so the user knows which account each avatar comes from. Change prop from single `oauthAvatarUrl` to `oauthAvatars?: Array<{ provider: 'google' | 'facebook'; url: string }>`.

**Q3:** For the store home page (`/s/[subdomain]`) OG image: the store has both `logoUrl` (square) and `coverImage` (banner, wider). Which should be the primary OG image?

**Answer:** Use `coverImage` as primary (landscape, better for Facebook/WhatsApp previews), `logoUrl` as fallback if no cover image, and no OG image if neither exists.

**Q4:** The product page OG block is currently commented out and uses `width: 1200, height: 1200` (square). Should we switch to landscape (1200x630)? Also, should Twitter/X card meta tags be added?

**Answer:** Yes, switch to landscape 1200x630 (Facebook recommended). Also add Twitter/X card meta tags (`summary_large_image`) for both store and product pages.

**Q5:** The initial idea mentions "account linking multi-provider." Beyond Supabase's automatic email-based linking (which already works in the callback), do we need a "Connected accounts" UI section anywhere in settings?

**Answer:** Yes, build a "Connected accounts" (Cuentas conectadas) section in the profile settings showing which providers (Google, Facebook) are linked to the account.

**Q6:** What should explicitly be out of scope for this spec?

**Answer:** Nothing should be excluded — implement everything possible: provider unlinking UI, all meta tags, connected accounts UI, account linking, etc.

### Existing Code to Reference

**Similar Features Identified:**
- Feature: Google OAuth button — Path: `features/auth/components/GoogleAuthButton.tsx`
- Feature: Google login action — Path: `features/auth/actions/handle-google-login.action.ts`
- Feature: OAuth constants — Path: `features/auth/constants/oauth.constants.ts`
- Feature: Auth messages constants — Path: `features/auth/constants/messages.ts`
- Feature: Login page (shows GoogleAuthButton + "coming soon" pattern) — Path: `app/[locale]/(public)/login/page.tsx`
- Feature: Signup page (shows GoogleAuthButton) — Path: `app/[locale]/(public)/signup/page.tsx`
- Feature: OAuth callback route (handles user creation on first login) — Path: `app/auth/callback/route.ts`
- Feature: MediaSelectorDialog (gallery tab with current single oauthAvatarUrl) — Path: `features/global/components/media/media-selector-dialog.tsx`
- Feature: MediaSelectorDialog types — Path: `features/profile/types/media-selector.types.ts`
- Feature: Profile header visual (lazy-fetches OAuth avatar, passes to dialog) — Path: `features/profile/components/profile-header-visual.tsx`
- Feature: SecurityPageContent (reads authUser.identities to detect provider) — Path: `features/auth/components/SecurityPageContent.tsx`
- Feature: Facebook data-deletion route (already implemented) — Path: `app/api/auth/facebook/data-deletion/route.ts`
- Feature: Facebook ID lookup data fn (already implemented) — Path: `features/auth/data/get-db-user-by-facebook-id.data.ts`
- Feature: Facebook signed-request verifier (already implemented) — Path: `features/auth/utils/verify-facebook-signed-request.ts`
- Feature: Storefront home page metadata (has OG title/description, missing images) — Path: `app/[locale]/s/[subdomain]/page.tsx`
- Feature: Product detail page metadata (OG block fully commented out) — Path: `app/[locale]/s/[subdomain]/products/[slug]/page.tsx`
- Feature: Storefront layout metadata — Path: `app/[locale]/s/[subdomain]/layout.tsx`
- Feature: Google logo icon (pattern to follow for Facebook logo) — Path: `features/global/components/icons/GoogleLogo.tsx`

### Follow-up Questions

No follow-up questions were needed.

## Visual Assets

### Files Provided:
No visual assets provided.

### Visual Insights:
Not applicable.

## Requirements Summary

### Functional Requirements

**Facebook OAuth Login:**
- Add `FacebookAuthButton` client component following the identical pattern as `GoogleAuthButton` (same structure: `useTransition`, toast loading/error/info, server action call, `window.location.href` redirect).
- Add `handle-facebook-login.action.ts` server action following `handle-google-login.action.ts` exactly, using `provider: 'facebook'` with Supabase `signInWithOAuth`.
- Add `FACEBOOK_OAUTH_PROVIDER = 'facebook' as const` to `features/auth/constants/oauth.constants.ts`.
- Add a `FacebookLogo` SVG icon component to `features/global/components/icons/` following the same export pattern as `GoogleLogo`.
- Add `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` env var to `.env.example` with documentation.
- When `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED=false` (or unset), render `FacebookAuthButton` as visually disabled with a "próximamente" tooltip using the existing `cursor-not-allowed` + `title` pattern from the login page.
- When `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED=true`, render as a fully functional button.
- Add Facebook button to both login (`/login`) and signup (`/signup`) pages, directly below `GoogleAuthButton`, in the same `footer` section.
- Add i18n message keys for Facebook OAuth loading/connecting/redirecting/error/button text in `features/auth/constants/messages.ts` under `AUTH_OAUTH_UI_MESSAGES`.
- The existing OAuth callback at `app/auth/callback/route.ts` already handles both providers (creates DB user on first login, links by email via Supabase). No changes needed there.

**Multi-Provider Avatars in MediaSelectorDialog:**
- Update `MediaSelectorDialogProps` in `features/profile/types/media-selector.types.ts`: remove `oauthAvatarUrl?: string | null`, add `oauthAvatars?: Array<{ provider: 'google' | 'facebook'; url: string }>`.
- Update `AvatarSource` type to remain accurate.
- In the gallery tab's avatar mode section, replace the current single tile with a group of tiles, one per provider. Each group has a small uppercase label ("Google", "Facebook") above its tile.
- Update `profile-header-visual.tsx` to fetch all connected provider avatars from `authUser.identities` (each identity has `identity_data.avatar_url`) instead of the single `user_metadata.avatar_url`. Map identities to the new `oauthAvatars` array shape.

**Connected Accounts UI (Cuentas conectadas):**
- Add a new "Cuentas conectadas" section to the profile settings area (where `SecurityPageContent` lives, i.e., the security/profile section).
- Read `authUser.identities` to determine which providers (`google`, `facebook`, `email`) are currently linked.
- Display each connected provider with its logo icon and provider name.
- Allow unlinking a provider (except when it would leave the user with no way to log in — e.g., cannot unlink the only provider if no password exists).
- Supabase provides `supabase.auth.unlinkIdentity(identity)` for unlinking.

**Open Graph Meta Tags — Store Home Page (`/s/[subdomain]`):**
- The `generateMetadata` in `app/[locale]/s/[subdomain]/page.tsx` already has `openGraph` with `title`, `description`, `type: 'website'`. Add an `images` array.
- Primary OG image: `store.coverImage` (landscape, ideal for Facebook/WhatsApp). Fallback: `store.logoUrl`. If neither exists: omit the `images` array entirely.
- When an image is provided, specify `width: 1200, height: 630, alt: store.name`.
- Add `url` field using the store's public URL (e.g., `https://${subdomain}.${ROOT_DOMAIN}`).
- Add `siteName: store.name`.
- Add Twitter card meta: `card: 'summary_large_image'`, `title: store.name`, `description`, `images` (same source logic as OG image).

**Open Graph Meta Tags — Product Detail Page (`/s/[subdomain]/products/[slug]`):**
- Uncomment and implement the commented-out `openGraph` block in `generateMetadata`.
- Use `product.images[0]?.url` as the OG image. Specify `width: 1200, height: 630` (landscape, Facebook recommended). Add `alt: product.name`.
- Use `product.seoTitle || product.name` as OG `title`.
- Use `product.seoDescription || product.description` as OG `description`.
- Set `type: 'product'`.
- Set `url` using the store's public subdomain domain pattern consistent with the rest of the codebase.
- Set `siteName` to the store name (already available on `product.store?.name`).
- Add Twitter card: `card: 'summary_large_image'`, `title`, `description`, and `images` (same first product image).
- If `product.images` is empty or undefined, omit the `images` field from both OG and Twitter card.

### Reusability Opportunities

- `GoogleAuthButton` is a direct template for `FacebookAuthButton` — structure, error handling, toast flow, and props are identical.
- `handle-google-login.action.ts` is a direct template for `handle-facebook-login.action.ts`.
- `GOOGLE_OAUTH_PROVIDER` constant pattern to reuse for `FACEBOOK_OAUTH_PROVIDER`.
- `GoogleLogo` icon is a template for the `FacebookLogo` icon structure (same export pattern).
- The existing "coming soon" disabled pattern already used in login page (`cursor-not-allowed`, `title={tNav("comingSoon")}` span) should be adapted into the `FacebookAuthButton` component itself using `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED`.
- `SecurityPageContent` already reads `authUser.identities` — the same data source is needed for the Connected Accounts section.
- `app/auth/callback/route.ts` requires no changes; Facebook login reuses the same callback.
- `features/auth/data/get-db-user-by-facebook-id.data.ts`, `features/auth/utils/verify-facebook-signed-request.ts`, and `app/api/auth/facebook/data-deletion/route.ts` are already implemented and in scope as completed prerequisites.

### Scope Boundaries

**In Scope:**
- `FacebookAuthButton` client component with feature-flag-controlled disabled/enabled state
- `handle-facebook-login.action.ts` server action
- `FacebookLogo` SVG icon component
- `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` env var documentation
- Facebook button on both login and signup pages
- i18n keys for Facebook OAuth UI messages
- `MediaSelectorDialog` updated to support multiple OAuth provider avatars with per-provider labels
- "Cuentas conectadas" section in profile settings showing linked providers with unlink capability
- OG meta tags with images for store home page (`coverImage` → `logoUrl` → none)
- OG meta tags with images for product detail page (first product image, landscape 1200x630)
- Twitter/X card (`summary_large_image`) for both storefront pages
- `url` and `siteName` OG fields for both pages

**Out of Scope:**
- Changes to `app/api/auth/facebook/data-deletion/route.ts` (already implemented)
- Changes to `app/auth/callback/route.ts` (already handles both providers)
- Changes to `features/auth/data/get-db-user-by-facebook-id.data.ts` (already implemented)
- Changes to `features/auth/utils/verify-facebook-signed-request.ts` (already implemented)
- Sessions and 2FA UI (deferred to a separate branch per prior decision)
- Structured data / JSON-LD schema (separate from OG tags, deferred to SEO optimization roadmap item)
- OG tags for any pages other than `/s/[subdomain]` and `/s/[subdomain]/products/[slug]`

### Technical Considerations

- `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` must be a `NEXT_PUBLIC_` prefix env var since the button is a client component that reads it at render time.
- Supabase automatically links accounts by email across providers when the project has "Link accounts" enabled — no custom linking logic is needed in the callback.
- Supabase identity unlinking uses `supabase.auth.unlinkIdentity(identity)` — must guard against leaving a user with zero authentication methods.
- The `ROOT_DOMAIN` constant (`features/subdomain/constants/domains.ts`) should be used when building canonical OG `url` values for storefront pages.
- `store.coverImage` and `store.logoUrl` fields are already included in `getStorePublicDataData` via `storeWithoutThemes` (the full Prisma store record minus the `themes` relation).
- Product images are already fetched in `getProductBySlugAction` and available as `product.images[0]?.url`.
- The store page already uses ISR (`revalidate = 3600`); OG tags will benefit from this automatically.
- All auth feature constants follow the pattern in `features/auth/constants/` (separate files per concern, barrel exported from `index.ts`).
- No new Prisma migrations are required — all data needed already exists in the schema.
