# Specification: User Public Profile

## Goal

Create a public profile page at `/u/[username]` with avatar, banner, bio, stats, a follow system with pending-request support, and three content tabs (Activity, Likes, Comments). Extend the `/profile` settings page with a "Perfil público" section for editing the same fields.

## User Stories

- As a visitor, I want to view any user's public profile at `/u/[username]` so I can see their activity, liked products, and follow them.
- As a profile owner, I want to control my public visibility and edit my display name, bio, location, and privacy settings both from my profile page and from the public profile itself.
- As a logged-in user visiting another profile, I want to follow or send a follow request so I can receive updates from that user.

## Specific Requirements

**Schema Migration**
- Add `@unique` to the `username` field on `User`; the migration must de-duplicate any colliding values (append numeric suffix) before adding the constraint
- Add new fields to `User`: `displayName String?`, `profileBio String? @db.Text`, `location String?`, `profileIsPublic Boolean @default(true)`, `showActivity Boolean @default(true)`, `showLocation Boolean @default(true)`, `showLikedProducts Boolean @default(true)`, `showComments Boolean @default(true)`
- Add `displayName` and `username` relations to `User`: `followedBy UserFollow[]`, `following UserFollow[]`, `productLikes ProductLike[]`
- New `UserFollow` model: `id`, `followerId`, `followingId`, `status FollowStatus`, `createdAt`, `updatedAt`; `@@unique([followerId, followingId])`; indexes on `followerId`, `followingId`, `status`
- New `ProductLike` model: `id`, `userId`, `productId`, `createdAt`; `@@unique([userId, productId])`; indexes on `userId`, `productId`
- New `FollowStatus` enum: `PENDING | ACCEPTED | REJECTED`; all new follow records for public profiles default to `ACCEPTED`, for private profiles default to `PENDING`

**New Feature Module**
- Create `features/user-profile/` with the standard sub-directories: `actions/`, `components/`, `data/`, `services/`, `types/`, `constants/`
- This feature is separate from `features/profile/` (which owns private account settings)
- Route lives at `app/[locale]/(public)/u/[username]/page.tsx` — publicly accessible with no auth required to view
- Page is a Server Component; follow status for the current viewer is resolved server-side in a single query (no layout shift); use try/catch on auth call, defaulting to unauthenticated state on error

**Public Profile Page — Header**
- Reuse `EntityBanner` from `features/global/components/entity-banner/` with avatar position `inside`
- Display: avatar, banner, `displayName` (falling back to `username`), `@username`, `profileBio`, `location` (only when `showLocation = true`), "Miembro desde" date
- When the viewer is the profile owner: avatar and banner are editable via `MediaSelectorDialog` (reuse same wiring as `ProfileHeaderVisual`) calling existing `updateAvatarAction` / `updateBannerAction`; show an "Editar perfil" button that opens a dialog to edit `displayName`, `profileBio`, `location`, `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`; show `NotificationBell` component (global, see below)
- When the viewer is another logged-in user: show Follow / Unfollow / "Solicitud enviada" button; Follow button calls server action which checks `profileIsPublic` and sets `status` accordingly
- When the viewer is unauthenticated: Follow button redirects to `/login?redirect=/u/[username]` — same pattern as order claim flow

**Follow System**
- Public profiles (`profileIsPublic = true`): follow creates `UserFollow` with `status = ACCEPTED` immediately; "Siguiendo" button click deletes the record (unfollow)
- Private profiles (`profileIsPublic = false`): follow creates `UserFollow` with `status = PENDING`; Follow button changes to "Solicitud enviada" (disabled)
- All follow toggle actions use server actions in `features/user-profile/actions/`, following `actionWrapper` + service + data layer pattern
- Follow counts update optimistically on the client via `useOptimistic`; roll back on server error

**NotificationBell (Global Component)**
- Lives at `features/global/components/notification-bell/` — not inside `features/user-profile/` — so it can be reused in the main app header in a future sprint
- Shows a badge with the count of pending follow requests; badge is hidden when count is 0
- Clicking opens a popover (desktop) or bottom drawer (mobile) listing each pending request: requester avatar, `@username` linked to their `/u/[username]`, Accept and Reject buttons
- Accept: server action updates `UserFollow.status` to `ACCEPTED`; count increments for both parties; revalidates profile path
- Reject: server action deletes the `UserFollow` record; revalidates profile path
- V1 is wired only to follow requests; component API must accept a generic `items` list so it can accommodate other notification types in future sprints

**Followers / Following Drawers**
- Clicking "X seguidores" stat opens a shadcn/ui `Drawer` listing follower users (avatar, `displayName`/`@username`, link to `/u/[username]`)
- Clicking "X siguiendo" stat opens an equivalent drawer for accounts the user follows
- Both drawers only include `ACCEPTED` follow relationships
- Use shadcn/ui `Drawer` component consistently (same as existing sidebar drawers)

**Private Profile State**
- When `profileIsPublic = false` and the viewer is neither the owner nor an accepted follower: render the full banner/avatar/username header but replace the stats + tabs area with a "Perfil privado" card (lock icon, explanation, and a Follow Request / Login CTA)
- The profile owner always sees their own full profile regardless of `profileIsPublic`
- Accepted followers see the full profile content

**Profile Tabs**
- Use shadcn/ui `Tabs` component (not the dark-styled backup version)
- Tab 1 "Actividad": owner sees full `ActivityLog` history; non-owner/public sees only social/purchase event types (not auth/billing/admin); extend `getActivityLogsData` with a `visibilityScope: 'owner' | 'public'` parameter and a `userId` filter (the existing data function is scoped to `storeId`; add `userId`-based querying alongside it); reuse `activity-log-card-*.tsx` display components
- Tab 2 "Me gusta": lists `ProductLike` records for the user with product card + store info; visibility controlled by `showLikedProducts` flag — if hidden and not own profile, show a placeholder; create new data query and product card display in `features/user-profile/`
- Tab 3 "Comentarios": render a "Próximamente" placeholder card only; no implementation; `showComments` field stored in schema for future use

**Stats Section**
- Render four `StatTile` components (reuse `features/global/components/stat-tile/stat-tile.tsx`): Seguidores count, Siguiendo count, Me gusta count, Miembro desde
- Seguidores and Siguiendo tiles are interactive (click → open respective drawer)
- Layout: sticky left sidebar on desktop (1 of 3/4 grid columns), stacked above tabs on mobile — adapt from `backup/features/profile/components/public-profile-client.tsx` 2-column grid structure

**Profile Settings Extension (`/profile` page)**
- Add a new "Perfil público" section to the existing `/profile` settings page (below the current fields)
- Fields: `displayName` (text input), `username` (text input with uniqueness validation), `profileBio` (textarea, 500-char max), `location` (text input)
- Privacy toggles: `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`
- Username field: debounced real-time uniqueness check via a server action; show clear inline error if the username is taken; prevent submission until resolved
- All changes go through server actions → service → data layer, following existing `features/profile/actions/` patterns

**Not-Found State and OpenGraph**
- Non-existent username: render a not-found page adapted from `backup/features/profile/components/not-found.tsx` — strip dark-mode-specific class names and glassmorphism styles; use shadcn/ui `Card`, standard Tailwind tokens, and current design system colors
- The page uses Next.js `notFound()` helper
- `generateMetadata` generates: `title` = `{displayName ?? username} (@{username})`, `description` from `profileBio`, `openGraph.images` from `avatarUrl`

## Existing Code to Leverage

**`features/profile/components/profile-header-visual.tsx`**
- Contains the complete `MediaSelectorDialog` + `EntityBanner` wiring for editable avatar and banner
- Replicate this pattern in the public profile own-profile header; call the same `updateAvatarAction` / `updateBannerAction` from `features/profile/actions/`

**`features/profile/actions/update-avatar.action.ts` and `update-banner.action.ts`**
- Existing server actions for persisting avatar/banner changes
- Import and call directly from the public profile feature; no duplication needed

**`features/activity-log/data/get-activity-logs.data.ts` and `features/activity-log/components/`**
- Extend the data function to accept `userId` (in addition to existing `storeId`) and a `visibilityScope` parameter to filter public-visible action types
- Reuse `activity-log-card-default.tsx`, `activity-log-card-row.tsx`, and `activity-log-container.tsx` for the Activity tab rendering

**`features/global/components/stat-tile/stat-tile.tsx`**
- Ready-to-use component for Seguidores, Siguiendo, Me gusta, and Miembro desde tiles
- Wrap each stat tile in a button/div to trigger drawer open for the clickable ones

**`backup/features/profile/components/public-profile-client.tsx`**
- Reference for the 2-column desktop grid layout (stats sidebar on left + tabs main area)
- Strip all dark-mode class names (`bg-gray-800`, `text-gray-300`, etc.) and replace with shadcn/ui tokens and standard Tailwind design tokens

## Out of Scope

- Email or push notifications when a follow is received or accepted
- Gamification (points, levels, badges, challenges) from the backup
- Full global notification center UI beyond the `NotificationBell` shell component
- Notification preferences configuration (the `/profile/notifications` section remains "coming soon")
- Comments tab implementation — no `ProductComment` model exists; tab is a placeholder only
- Storefront-level reviews or product ratings
- Profile deletion or anonymization changes
- GDPR/cleanup flows for `UserFollow` or `ProductLike` data
- "Explore users" search or discovery page
- Follow-request notifications beyond the in-page `NotificationBell` (no emails, no push)
