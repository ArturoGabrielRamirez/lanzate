# Specification: Facebook Login + Open Graph Meta Tags

## Goal

Add Facebook OAuth login (with feature-flag-controlled availability) alongside multi-provider avatar support and a Connected Accounts settings section, and complete Open Graph / Twitter card meta tags for the two storefront pages.

## User Stories

- As a visitor, I want to sign in or sign up with Facebook so that I can access my account using my social identity.
- As a store owner, I want my storefront and product pages to show rich link previews on Facebook, WhatsApp, and X so that sharing links drives more traffic.
- As an authenticated user, I want to see and manage which social accounts are linked to my profile so that I can control my login options.

## Specific Requirements

**FacebookAuthButton component**
- Create `features/auth/components/FacebookAuthButton.tsx` following `GoogleAuthButton.tsx` exactly: `useTransition`, `toast.loading` → server action → `toast.dismiss` → `toast.error` or `toast.info` + `window.location.href` redirect.
- Read `process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` at render time; when falsy, wrap the button in a `<span>` with `className="cursor-not-allowed"` and `title={t('comingSoon')}` (same pattern as the help link in `login/page.tsx`), keeping the button itself visually rendered but pointer-events-disabled.
- When enabled, the button is fully functional and calls `handleFacebookLoginAction(locale)`.
- Use `FacebookLogo` icon with `className="h-5 w-5 mr-2"`, `variant="outline"`, `size="lg"`, `className="w-full"` — identical to `GoogleAuthButton`.
- Add the button to `app/[locale]/(public)/login/page.tsx` and `app/[locale]/(public)/signup/page.tsx` directly below `<GoogleAuthButton>` inside the same `footer` div / space-y container.

**handle-facebook-login.action.ts server action**
- Create `features/auth/actions/handle-facebook-login.action.ts` mirroring `handle-google-login.action.ts` exactly.
- Use `FACEBOOK_OAUTH_PROVIDER` constant; pass `provider: FACEBOOK_OAUTH_PROVIDER` to `supabase.auth.signInWithOAuth`.
- The redirect URL uses the same `NEXT_PUBLIC_BASE_URL || DEV_BASE_URL` pattern with `/auth/callback?locale=${locale}`.
- No changes to `app/auth/callback/route.ts` — it already handles both providers.

**OAuth constants and i18n messages**
- Add `FACEBOOK_OAUTH_PROVIDER = 'facebook' as const` to `features/auth/constants/oauth.constants.ts`.
- Add `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` to `.env.example` with a comment explaining the feature-flag purpose and that the Facebook app is in test mode.
- Add Facebook-specific keys to `AUTH_OAUTH_UI_MESSAGES` in `features/auth/constants/messages.ts`: `FACEBOOK_LOADING`, `FACEBOOK_CONNECTING`, `FACEBOOK_REDIRECTING`, `FACEBOOK_ERROR`, `FACEBOOK_BUTTON` — following the same `"auth.oauthUi.*"` key namespace.

**FacebookLogo SVG icon**
- Create `features/global/components/icons/FacebookLogo.tsx` following `GoogleLogo.tsx` exactly: named export, single `className?: string` prop, `aria-hidden="true"`, `focusable="false"`, `width="1em"` `height="1em"`, official Facebook brand blue (`#1877F2`) SVG path.
- Export from the icons barrel (`features/global/components/icons/index.ts`).

**MediaSelectorDialog multi-provider avatars**
- In `features/profile/types/media-selector.types.ts`, replace `oauthAvatarUrl?: string | null` with `oauthAvatars?: Array<{ provider: 'google' | 'facebook'; url: string }>` on `MediaSelectorDialogProps`. Keep `AvatarSource` type accurate (it already has `'oauth'`).
- In `features/global/components/media/media-selector-dialog.tsx`, replace the single OAuth avatar tile in the gallery/avatar section with a mapped group: for each entry in `oauthAvatars`, render a small uppercase provider label (`"Google"` / `"Facebook"`) followed by its `SelectableTile`. Omit group entirely if `oauthAvatars` is empty or undefined.
- In `features/profile/components/profile-header-visual.tsx`, replace the single `oauthAvatarUrl` state with `oauthAvatars` state (`Array<{ provider: 'google' | 'facebook'; url: string }>`). In `handleEditAvatar`, after `getCurrentUserAction`, map `result.payload.authUser.identities` — filtering for `provider === 'google' | 'facebook'` — to `{ provider, url: identity.identity_data?.avatar_url }`, skipping entries without a url. Pass the result as `oauthAvatars` to `MediaSelectorDialog`.

**Connected Accounts section (Cuentas conectadas)**
- Create a new async server component `features/auth/components/ConnectedAccountsContent.tsx` that calls `requireAuth()`, reads `authUser.identities`, and renders a `ConnectedAccountsView` client component.
- `ConnectedAccountsView` (separate client component in `features/auth/components/`) receives the identities list and renders each provider (`google`, `facebook`, `email`) with its logo icon and provider display name.
- For each non-email provider that is linked, show an "Unlink" button. Guard: disable unlink if it would leave the user with zero login methods (i.e., it is the only identity AND the user has no `email` identity / no password set). Mirror the `hasPasswordIdentity` logic already present in `SecurityPageContent`.
- The unlink action calls a new server action `features/auth/actions/unlink-identity.action.ts` that uses `supabase.auth.unlinkIdentity(identity)` and returns a standard `ServerResponse`. On success, refresh the page or revalidate the relevant path.
- Render `ConnectedAccountsContent` inside the profile security settings page (alongside `SecurityPageContent`) wrapped in its own `Suspense` boundary.

**Open Graph — Store Home Page**
- In `app/[locale]/s/[subdomain]/page.tsx` `generateMetadata`, extend the existing `openGraph` object.
- Add `url: \`https://${subdomain}.${ROOT_DOMAIN}\`` (import `ROOT_DOMAIN` from `@/features/subdomain/constants/domains`).
- Add `siteName: store.name`.
- Add `images`: derive the URL as `store.coverImage ?? store.logoUrl ?? null`; if non-null, add `[{ url, width: 1200, height: 630, alt: store.name }]`; if null, omit `images` entirely.
- Add a top-level `twitter` key: `{ card: 'summary_large_image', title: store.name, description, images: [ogImageUrl] }` using the same image source — omit `images` if no image.

**Open Graph — Product Detail Page**
- In `app/[locale]/s/[subdomain]/products/[slug]/page.tsx` `generateMetadata`, replace the commented-out `openGraph` and `twitter` blocks with implemented versions.
- `openGraph.title`: `product.seoTitle || product.name`. `openGraph.description`: `product.seoDescription || product.description`. `openGraph.type: 'product'`. `openGraph.siteName`: `product.store?.name`. `openGraph.url`: `` `https://${subdomain}.${ROOT_DOMAIN}/s/${subdomain}/products/${slug}` ``.
- `openGraph.images`: if `product.images?.[0]?.url` exists, `[{ url: product.images[0].url, width: 1200, height: 630, alt: product.name }]`; otherwise omit `images`.
- `twitter`: `{ card: 'summary_large_image', title, description }` plus `images: [product.images[0].url]` only when image exists.
- Keep the existing `alternates.canonical` and `robots` fields intact.

## Existing Code to Leverage

**`features/auth/components/GoogleAuthButton.tsx`**
- Direct structural template for `FacebookAuthButton`: copy the entire shape — `useTransition`, toast sequence, action call, `window.location.href`, disabled prop, Button variant/size/className, and logo icon placement.

**`features/auth/actions/handle-google-login.action.ts`**
- Direct template for `handle-facebook-login.action.ts`: copy entirely and substitute `GOOGLE_OAUTH_PROVIDER` → `FACEBOOK_OAUTH_PROVIDER` and update the JSDoc provider name.

**`features/global/components/icons/GoogleLogo.tsx`**
- Structural template for `FacebookLogo.tsx`: same prop signature `{ className?: string }`, same SVG attributes (`aria-hidden`, `focusable`, `width="1em"`, `height="1em"`). Replace paths and colors with Facebook's official `#1877F2` `f` mark SVG.

**`features/auth/components/SecurityPageContent.tsx`**
- Shows the `requireAuth()` + `authUser.identities` pattern and how to split an async server component from its view. `ConnectedAccountsContent` must follow this identical split.

**`features/profile/components/profile-header-visual.tsx` (oauthFetched lazy pattern)**
- The `oauthFetched` guard (fetch once on first dialog open, then skip) must be adapted for the new `oauthAvatars` array state. Same `getCurrentUserAction` call, same lazy approach.

**`app/[locale]/s/[subdomain]/page.tsx` (existing openGraph)**
- The current `openGraph` object already has `title`, `description`, `type: 'website'`; extend it in-place rather than replacing.

## Out of Scope

- Changes to `app/api/auth/facebook/data-deletion/route.ts` (already implemented)
- Changes to `app/auth/callback/route.ts` (already handles both providers)
- Changes to `features/auth/data/get-db-user-by-facebook-id.data.ts` (already implemented)
- Changes to `features/auth/utils/verify-facebook-signed-request.ts` (already implemented)
- Sessions management UI and 2FA (deferred to a separate branch)
- Structured data / JSON-LD schema markup
- Open Graph tags for any page other than `/s/[subdomain]` and `/s/[subdomain]/products/[slug]`
- Adding a password to an account via the Connected Accounts section (handled by existing SecurityPageContent)
- New Prisma migrations (no schema changes required)
