# Task Breakdown: User Public Profile

## Overview

Total Task Groups: 6
Approximate Total Tasks: 35+ sub-tasks across all groups

Feature creates the public profile page at `/u/[username]`, the follow system with pending-request support, the global `NotificationBell` component, three content tabs, and extends the `/profile` settings page with a "Perfil público" section. Requires a schema migration for new fields, `UserFollow`, `ProductLike`, and `FollowStatus`.

---

## Task List

### Task Group 1: Database Layer — Schema Migration

**Dependencies:** None

- [x] 1.0 Complete database schema migration
  - [x] 1.1 Write 2–5 focused tests for schema correctness
    - Verify `username` `@unique` constraint is enforced (inserting duplicate raises)
    - Verify `UserFollow` `@@unique([followerId, followingId])` prevents duplicate pairs
    - Verify `ProductLike` `@@unique([userId, productId])` prevents duplicate pairs
    - Verify new boolean fields on `User` default to `true`
    - Verify `FollowStatus` enum values are accessible (`PENDING`, `ACCEPTED`, `REJECTED`)
  - [x] 1.2 Extend `User` model in `schema.prisma`
    - Add `@unique` to existing `username` field
    - Add `displayName String? @map("display_name")`
    - Add `profileBio String? @map("profile_bio") @db.Text`
    - Add `location String? @map("location")`
    - Add `profileIsPublic Boolean @default(true) @map("profile_is_public")`
    - Add `showActivity Boolean @default(true) @map("show_activity")`
    - Add `showLocation Boolean @default(true) @map("show_location")`
    - Add `showLikedProducts Boolean @default(true) @map("show_liked_products")`
    - Add `showComments Boolean @default(true) @map("show_comments")`
    - Add relations: `followedBy UserFollow[] @relation("user_following")`, `following UserFollow[] @relation("user_follows")`, `productLikes ProductLike[]`
  - [x] 1.3 Add `FollowStatus` enum to `schema.prisma`
    - Values: `PENDING`, `ACCEPTED`, `REJECTED`
  - [x] 1.4 Add `UserFollow` model
    - `id String @id @default(cuid())`
    - `followerId String @map("follower_id")`, `followingId String @map("following_id")`
    - `status FollowStatus @default(ACCEPTED)`
    - `createdAt DateTime @default(now()) @map("created_at")`, `updatedAt DateTime @updatedAt @map("updated_at")`
    - `@@unique([followerId, followingId])`
    - `@@index([followerId])`, `@@index([followingId])`, `@@index([status])`
    - Relations to `User` via `@relation("user_following")` and `@relation("user_follows")`
    - `@@map("user_follows")`
  - [x] 1.5 Add `ProductLike` model
    - `id String @id @default(cuid())`
    - `userId String @map("user_id")`, `productId String @map("product_id")`
    - `createdAt DateTime @default(now()) @map("created_at")`
    - `@@unique([userId, productId])`
    - `@@index([userId])`, `@@index([productId])`
    - `@@map("product_likes")`
    - Note: no `updatedAt` — likes are created or deleted, never updated
  - [x] 1.6 Create migration with `--create-only` flag to allow editing before applying
    - Name: `add_user_public_profile`
    - Edit the generated SQL to include de-duplication logic **before** the `@unique` constraint on `username`: update rows with duplicate usernames by appending a numeric suffix (e.g. `_2`, `_3`) to all but the oldest record
    - Verify generated SQL includes: de-duplication UPDATE, new `User` columns with correct defaults, `FollowStatus` enum, `user_follows` table, `product_likes` table, all indexes
  - [x] 1.7 Apply migration and regenerate Prisma client
    - Run `bunx prisma migrate dev`
    - Run `bunx prisma generate`
  - [x] 1.8 Ensure schema tests pass
    - Run ONLY the 2–5 tests written in 1.1

**Acceptance Criteria:**
- The 2–5 tests written in 1.1 pass
- Migration applies cleanly without data loss; existing users keep their usernames (de-duplicated if needed)
- `prisma generate` succeeds and new types (`UserFollow`, `ProductLike`, `FollowStatus`) are available
- All new boolean `User` fields default to `true` for existing rows

---

### Task Group 2: Feature Module Core — Data, Services & Actions

**Dependencies:** Task Group 1

- [x] 2.0 Complete the `features/user-profile/` backend layer
  - [x] 2.1 Write 3–6 focused tests for the backend layer
    - `getPublicProfileData` returns correct user + follow status for viewer
    - `getPublicProfileData` returns `null` for a non-existent username
    - `followUserService` creates a `UserFollow` with `status = ACCEPTED` for a public profile
    - `followUserService` creates a `UserFollow` with `status = PENDING` for a private profile
    - `checkUsernameAvailabilityAction` returns an error for a username already taken by another user
    - `getActivityLogsData` with `visibilityScope: 'public'` excludes auth/billing/admin event types
  - [x] 2.2 Scaffold `features/user-profile/` module structure
    - Create directories: `actions/`, `components/`, `data/`, `services/`, `types/`, `constants/`
    - Create `index.ts` barrel files in each directory
  - [x] 2.3 Define types in `features/user-profile/types/`
    - `PublicProfileUser`: `Prisma.UserGetPayload` with `_count` for `followedBy`, `following`, `productLikes`
    - Re-export `FollowStatus` and `UserFollow` from `@prisma/client`
    - `EditProfileInput`: `Pick<User, 'displayName' | 'profileBio' | 'location' | 'profileIsPublic' | 'showActivity' | 'showLocation' | 'showLikedProducts' | 'showComments'>`
    - Component prop types: `ProfileHeaderProps`, `FollowButtonProps`, `ProfileTabsProps`, `StatsDrawerProps` — never define props inline in component files
  - [x] 2.4 Create data layer in `features/user-profile/data/`
    - `getPublicProfileData(username, viewerId?)` — single query for user + viewer follow record + counts; returns `null` if not found; import `prisma` from `@/features/core`
    - `createFollowData(followerId, followingId, status)` — inserts `UserFollow`
    - `deleteFollowData(followerId, followingId)` — deletes `UserFollow` by pair
    - `getFollowStatusData(followerId, followingId)` — returns existing `UserFollow` or `null`
    - `getFollowersData(userId)` — returns accepted followers with avatar + username
    - `getFollowingData(userId)` — returns accepted following with avatar + username
    - `getLikedProductsData(userId)` — returns `ProductLike` records including product + store info
    - `updatePublicProfileData(userId, input)` — updates profile fields on `User`
    - `checkUsernameAvailabilityData(username, excludeUserId)` — returns `true` if username is free
  - [x] 2.5 Create Yup validation schemas (follow existing `validation-schemas` pattern)
    - `editProfileSchema`: `displayName` (optional, max 100), `profileBio` (optional, max 500), `location` (optional, max 100), all boolean toggles optional
    - `followUserSchema`: `followingId` required string
    - `usernameSchema`: alphanumeric + underscore only, 3–30 chars
  - [x] 2.6 Create service layer in `features/user-profile/services/`
    - `followUserService(followerId, followingId)` — fetches target user's `profileIsPublic`, sets `status` to `ACCEPTED` or `PENDING`, calls `createFollowData`; throws if record already exists
    - `unfollowUserService(followerId, followingId)` — calls `deleteFollowData`; throws if no record found
    - `updatePublicProfileService(userId, input)` — calls `updatePublicProfileData`
    - `checkUsernameAvailabilityService(username, userId)` — calls `checkUsernameAvailabilityData`
  - [x] 2.7 Create server actions in `features/user-profile/actions/`
    - All actions must use `actionWrapper` from `@/features/core` and validate with Yup
    - `followUserAction(followingId)` — authenticates, calls `followUserService`, `revalidatePath` for the target user's `/u/[username]`
    - `unfollowUserAction(followingId)` — authenticates, calls `unfollowUserService`, revalidates
    - `updatePublicProfileAction(formData)` — validates with `editProfileSchema`, calls `updatePublicProfileService`, revalidates `/profile` and `/u/[username]`
    - `checkUsernameAvailabilityAction(username)` — validates with `usernameSchema`, calls `checkUsernameAvailabilityService`; no `revalidatePath` (read-only)
    - `updateUsernameAction(username)` — validates format, checks availability, updates; revalidates `/profile` and `/u/[username]`
  - [x] 2.8 Extend `features/activity-log/data/get-activity-logs.data.ts`
    - Add optional `userId?: string` parameter alongside existing `storeId`
    - Add optional `visibilityScope?: 'owner' | 'public'` parameter
    - When `visibilityScope === 'public'`, filter to only social/purchase event types (store follows, product purchases, store creation); exclude auth, billing, and admin action types
    - Keep existing call signatures backward-compatible; existing callers passing only `storeId` must continue to work unchanged
  - [x] 2.9 Create constants in `features/user-profile/constants/`
    - `PROFILE_MESSAGES`: Spanish success/error strings for all actions
    - `PUBLIC_ACTIVITY_TYPES`: array of `ActivityType` values visible to non-owner viewers
  - [x] 2.10 Ensure backend layer tests pass
    - Run ONLY the 3–6 tests written in 2.1

**Acceptance Criteria:**
- The 3–6 tests written in 2.1 pass
- All server actions use `actionWrapper` + Yup validation — no manual try/catch in action files
- Three-layer separation maintained: action → service → data; no Prisma calls in services or actions
- `get-activity-logs.data.ts` is backward-compatible; existing callers unaffected
- All types live in `features/user-profile/types/`, never inline in component files

---

### Task Group 3: Global NotificationBell Component

**Dependencies:** Task Group 2

- [x] 3.0 Complete the global `NotificationBell` component
  - [x] 3.1 Write 2–4 focused tests for the NotificationBell
    - Badge displays correct pending request count
    - Badge is hidden (not rendered) when count is 0
    - Accept action updates `UserFollow.status` to `ACCEPTED` and revalidates
    - Reject action deletes the `UserFollow` record and revalidates
  - [x] 3.2 Create follow-request data query and management actions
    - `getPendingFollowRequestsData(userId)` in `features/global/data/` — returns pending `UserFollow` records with requester's avatar + username + link to `/u/[username]`
    - `acceptFollowRequestAction(followId)` in `features/global/actions/` — uses `actionWrapper`, updates `UserFollow.status` to `ACCEPTED`, revalidates the profile owner's `/u/[username]`
    - `rejectFollowRequestAction(followId)` in `features/global/actions/` — uses `actionWrapper`, deletes `UserFollow` record, revalidates
  - [x] 3.3 Define types for NotificationBell in `features/global/components/notification-bell/`
    - `NotificationItem`: generic type with `id`, `type` (string union, extensible), `avatar`, `label`, `href`, `actions: NotificationAction[]`
    - `NotificationAction`: `{ label: string; onClick: () => void | Promise<void>; variant?: ButtonVariant }`
    - `NotificationBellProps`: `items: NotificationItem[]`, `count: number`
    - Design for extensibility: future notification types (order updates, store events) can be added without changing the component API
  - [x] 3.4 Build `NotificationBell` client component at `features/global/components/notification-bell/notification-bell.tsx`
    - Bell icon button from global icons (lucide-react `Bell`); shadcn/ui `Badge` overlay showing `count`; badge hidden when `count === 0`
    - Desktop (md+): shadcn/ui `Popover` containing the pending request list
    - Mobile (<md): shadcn/ui `Drawer` (bottom drawer, consistent with existing sidebar drawer pattern)
    - Each request item: requester avatar, `@username` as a link to `/u/[username]`, Accept button, Reject button
    - Accept/Reject buttons call `acceptFollowRequestAction` / `rejectFollowRequestAction` via `useTransition`; show toast on error
    - Component is a Client Component (`"use client"`)
  - [x] 3.5 Ensure NotificationBell tests pass
    - Run ONLY the 2–4 tests written in 3.1

**Acceptance Criteria:**
- The 2–4 tests written in 3.1 pass
- `NotificationBell` lives at `features/global/components/notification-bell/` — not inside `features/user-profile/`
- Component API accepts generic `items` list, ready for future notification types beyond follow requests
- Desktop: shadcn/ui `Popover`; mobile: bottom `Drawer` — consistent with existing sidebar drawer pattern
- Both management actions use `actionWrapper` and revalidate the correct paths

---

### Task Group 4: Public Profile Page

**Dependencies:** Task Groups 2 and 3

- [x] 4.0 Complete the public profile page at `/u/[username]`
  - [x] 4.1 Write 3–6 focused tests for the public profile page
    - Page renders `displayName` when set; falls back to `username` when not
    - Unauthenticated visitor sees a Follow button that navigates to `/login?redirect=/u/[username]`
    - Private profile with non-owner, non-accepted-follower viewer renders "Perfil privado" card; tabs are not rendered
    - Non-existent username triggers Next.js `notFound()`
    - `generateMetadata` returns correct `title` and `openGraph.images`
    - Owner sees "Editar perfil" button and `NotificationBell` (not the Follow button)
  - [x] 4.2 Create the route and Server Component page
    - File: `app/[locale]/(public)/u/[username]/page.tsx`
    - Wrap auth call in `try/catch`; default to `viewerId = undefined` on error to prevent cascade failures
    - Call `getPublicProfileData(username, viewerId)` — single query for all page data
    - If result is `null`, call `notFound()`
    - Derive viewer role booleans: `isOwner`, `isAcceptedFollower`
    - Determine `canViewContent`: `isOwner || (profileIsPublic && ...) || isAcceptedFollower`
    - `generateMetadata({ params })`: title `{displayName ?? username} (@{username})`, description from `profileBio`, `openGraph.images` from `avatarUrl`
    - Compose sub-components as props receivers; no business logic in the page file
  - [x] 4.3 Build `UserProfileHeader` server component
    - Reuse `EntityBanner` from `features/global/components/entity-banner/` with `avatarPosition="inside"`
    - Display: avatar, banner, `displayName ?? username`, `@username`, `profileBio`, `location` (only when `showLocation === true`), "Miembro desde" formatted date
    - When `isOwner`: render `MediaSelectorDialog` for avatar/banner (reuse wiring from `features/profile/components/profile-header-visual.tsx`; call existing `updateAvatarAction` / `updateBannerAction` from `features/profile/actions/` — no duplication); render "Editar perfil" `Button` that opens `EditProfileDialog`; render `NotificationBell` with pending follow request count
    - When authenticated non-owner: render `FollowButton`
    - When unauthenticated: render a `Button` as a link to `/login?redirect=/u/[username]` (same redirect pattern as order claim flow)
  - [x] 4.4 Build `EditProfileDialog` client component
    - shadcn/ui `Dialog` triggered by "Editar perfil" button
    - Fields: `displayName` (shadcn/ui `Input`), `profileBio` (shadcn/ui `Textarea`, max 500 chars with character counter), `location` (shadcn/ui `Input`)
    - Privacy toggles using shadcn/ui `Switch`: `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`; each with label text
    - Submit calls `updatePublicProfileAction`; use `useTransition` + toast feedback
    - Prop types defined in `features/user-profile/types/` (never inline)
  - [x] 4.5 Build `FollowButton` client component
    - Three states driven by `currentStatus` prop: Follow (primary Button), Siguiendo (outline Button — click → `unfollowUserAction`), Solicitud enviada (disabled Button)
    - Use `useOptimistic` to update follower count immediately on click; roll back on server error
    - Wrap action calls in `useTransition`; show toast on error
  - [x] 4.6 Build stats section with Followers/Following drawers
    - Render four `StatTile` components (import from `features/global/components/stat-tile/stat-tile.tsx`): Seguidores count, Siguiendo count, Me gusta count, Miembro desde
    - Wrap Seguidores and Siguiendo `StatTile` instances as interactive buttons (`onClick` → open respective drawer)
    - `FollowersDrawer`: shadcn/ui `Drawer`; lists followers with avatar, `displayName`/`@username`, link to `/u/[username]`; only `ACCEPTED` records; data from `getFollowersData`
    - `FollowingDrawer`: same pattern for accounts the user follows; data from `getFollowingData`
    - Desktop layout: sticky left sidebar (1 of 4 grid columns); mobile: stacked above tabs
    - Adapt 2-column grid structure from `backup/features/profile/components/public-profile-client.tsx`; replace every dark-mode class (`bg-gray-800`, `text-gray-300`, `border-gray-700`, glassmorphism, etc.) with current shadcn/ui tokens and standard Tailwind design tokens
  - [x] 4.7 Build profile tabs area
    - Use shadcn/ui `Tabs` component — not the backup dark-styled version
    - Tab 1 "Actividad": fetches via `getPublicActivityLogsAction`; pass `userId` and `visibilityScope` (`'owner'` if `isOwner`, else `'public'`); if `showActivity === false` and not owner, show a placeholder message instead of the log
    - Tab 2 "Me gusta": render list of liked products via `getLikedProductsAction`; each item shows product card + store name + link to storefront product; if `showLikedProducts === false` and not owner, show a placeholder card
    - Tab 3 "Comentarios": render a "Próximamente" shadcn/ui `Card` — no data fetching, no implementation
  - [x] 4.8 Build private profile card
    - Shown when `profileIsPublic === false` AND viewer is neither owner nor accepted follower
    - Full `UserProfileHeader` renders normally (banner, avatar, username visible)
    - Stats + tabs area replaced with a shadcn/ui `Card`: lock icon (from global icons), explanation text in Spanish, CTA — logged-in users see "Enviar solicitud" button (calls `followUserAction`), unauthenticated users see "Iniciar sesión" link to `/login?redirect=/u/[username]`
  - [x] 4.9 Build not-found component
    - Create `features/user-profile/components/user-profile-not-found.tsx`
    - Adapt `backup/features/profile/components/not-found.tsx` as reference
    - Strip all dark-mode class names, glassmorphism, and integer-ID patterns
    - Use shadcn/ui `Card`, standard Tailwind tokens, current design system colors only
    - Page calls Next.js `notFound()` which renders this via a `not-found.tsx` file in the route segment
  - [x] 4.10 Apply responsive layout (mobile-first)
    - Mobile: header single-column, stats stacked above tabs, drawers as full-height bottom sheet
    - Desktop (md+): 2-column grid — stats sidebar sticky on left (col-span-1 of 4), tabs main area (col-span-3 of 4)
    - Ensure all tap targets (Follow button, stat tiles, drawer triggers) are minimum 44×44px
  - [x] 4.11 Ensure public profile page tests pass
    - Run ONLY the 3–6 tests written in 4.1

**Acceptance Criteria:**
- The 3–6 tests written in 4.1 pass
- Page is a Server Component; auth resolved server-side with try/catch (no layout shift)
- Owner: editable avatar/banner + EditProfileDialog + NotificationBell (reuses existing actions, no duplication)
- Authenticated non-owner: FollowButton with optimistic count updates; roll back on error
- Unauthenticated visitor: Follow button redirects to `/login?redirect=/u/[username]`
- Private profile: "Perfil privado" card for non-owner, non-accepted-follower viewers
- Not-found: Next.js `notFound()` triggers adapted not-found component; no dark-mode styles from backup
- OpenGraph metadata correct for title, description, and image
- No dark-mode class names from backup in any component; all props in `features/user-profile/types/`

---

### Task Group 5: Profile Settings Extension

**Dependencies:** Task Group 2 (can be built in parallel with Task Group 4)

- [x] 5.0 Extend the `/profile` settings page with a "Perfil público" section
  - [x] 5.1 Write 2–4 focused tests for the settings extension
    - `updatePublicProfileAction` saves `displayName`, `profileBio`, and `location` correctly
    - `checkUsernameAvailabilityAction` returns an error when the username is taken by another user
    - Username field with an invalid format (e.g. spaces, special characters) fails `usernameSchema` validation
    - Privacy toggles are persisted correctly via `updatePublicProfileAction`
  - [x] 5.2 Build `PublicProfileSettingsSection` client component at `features/user-profile/components/public-profile-settings-section.tsx`
    - `displayName` field: shadcn/ui `Input`, optional
    - `username` field: shadcn/ui `Input`; debounced real-time uniqueness check (call `checkUsernameAvailabilityAction` on change after 400ms); show inline error below field if taken; disable form submission while check is pending or returns an error
    - `profileBio` field: shadcn/ui `Textarea`, max 500 chars; show character counter (e.g. "240 / 500")
    - `location` field: shadcn/ui `Input`, optional
    - Privacy toggles section: shadcn/ui `Switch` for `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`; each with label and short description text
    - Submit button calls `updatePublicProfileAction` (and `updateUsernameAction` when username changed); use `useTransition` + toast feedback
    - All prop types defined in `features/user-profile/types/`
  - [x] 5.3 Integrate "Perfil público" section into the existing `/profile` settings page
    - Add `PublicProfileSettingsSection` below the current profile fields in the `/profile` page
    - Pass current user's `displayName`, `username`, `profileBio`, `location`, and toggle values as initial values
    - Match the visual style of existing profile settings sections: same Card/surface component, spacing, typography, and divider pattern
  - [x] 5.4 Ensure profile settings extension tests pass
    - Run ONLY the 2–4 tests written in 5.1

**Acceptance Criteria:**
- The 2–4 tests written in 5.1 pass
- Username uniqueness check is debounced (400ms); inline error displayed below field when taken
- Form submission is blocked while uniqueness check is in-flight or returns an error
- All five privacy toggles use shadcn/ui `Switch` with descriptive labels
- "Perfil público" section is visually consistent with existing `/profile` settings sections

---

### Task Group 6: Test Review and Gap Analysis

**Dependencies:** Task Groups 1–5

- [x] 6.0 Review all feature tests and fill critical gaps only
  - [x] 6.1 Review tests written in Task Groups 1–5
    - Group 1: 2–5 schema/migration tests
    - Group 2: 3–6 backend layer tests
    - Group 3: 2–4 NotificationBell tests
    - Group 4: 3–6 public profile page tests
    - Group 5: 2–4 profile settings extension tests
    - Total existing: approximately 12–25 tests
  - [x] 6.2 Analyze coverage gaps for this feature only
    - Identify uncovered critical user workflows: view public profile → follow → notification bell → accept/reject → counter updates
    - Check integration between follow action and activity log (does a follow action create an ActivityLog entry visible in public scope?)
    - Check the complete private profile flow: unauthenticated → login redirect → return → follow request → pending state
    - Do NOT audit the entire application's test coverage
  - [x] 6.3 Write up to 10 additional strategic tests to fill identified gaps
    - Focus on end-to-end integration points and multi-step user workflows
    - Prioritize over unit test gaps for individual utilities
    - Skip edge cases, performance tests, and accessibility checks unless business-critical
  - [x] 6.4 Run all feature-specific tests only
    - Run ONLY tests related to this spec (Groups 1–5 tests + new tests from 6.3)
    - Expected total: approximately 22–35 tests
    - Do NOT run the full application test suite

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 22–35 total)
- Critical user workflows are covered end-to-end
- No more than 10 additional tests added in this group
- Test scope is limited exclusively to this spec's feature requirements

---

## Execution Order

Recommended implementation sequence:

1. **Database Layer** — Task Group 1 (no dependencies; everything else depends on new schema types)
2. **Feature Module Core** — Task Group 2 (data/services/actions layer; depends on Group 1)
3. **Global NotificationBell** — Task Group 3 (depends on Group 2 follow-request actions)
4. **Public Profile Page** — Task Group 4 (depends on Groups 2 and 3)
5. **Profile Settings Extension** — Task Group 5 (depends on Group 2; can run in parallel with Group 4)
6. **Test Review and Gap Analysis** — Task Group 6 (depends on all prior groups)
