# Spec Requirements: User Public Profile

## Initial Description

Perfil público de usuario /u/[username] — página pública con avatar, banner, bio, ubicación, stats (seguidores/siguiendo), sistema de follows, tabs de actividad/me gusta/comentarios. Usar los mismos componentes de edición de imagen que el perfil privado de Lanzate (MediaSelectorDialog + EntityBanner). Referencia: backup/features/profile/ — adaptar estructura visual, descartar gamificación. Schema V4 actual no tiene profileBio, location, profileIsPublic, showActivity, showLocation, UserFollow — requiere migration.

---

## Requirements Discussion

### First Round Questions

**Q1:** The current `User` model only has `username` (auto-generated from email prefix) — no `first_name` or `last_name`. Should we add a user-editable `displayName` field, bring in `firstName`/`lastName` like the backup, or just use `username` as the display name for V1?
**Answer:** Add a user-editable `displayName` field to the schema. Also add username editing UI in `/profile`.

**Q2:** The `username` field in the current `User` model has no `@unique` constraint, but `/u/[username]` requires unique usernames. Should we also add a username-editing UI?
**Answer:** Yes — add `@unique` constraint to username AND add username editing UI in `/profile` settings.

**Q3:** No `ProductLike` model exists yet (only `ProductReview`). For the Likes tab, should we add a `ProductLike` model and implement the full tab, render it as "coming soon", or omit it entirely?
**Answer:** Option (a) — create `ProductLike` model in the schema and implement the full tab in this sprint.

**Q4:** The new `profileBio` and `location` fields need to be editable somewhere. Should the edit form live in `/profile` settings, via an "Editar perfil" dialog on `/u/[username]` when viewing own profile, or both?
**Answer:** Option (c) — both places: a section in `/profile` settings AND an "Editar perfil" button/dialog on `/u/[username]` when viewing your own profile.

**Q5:** When `profileIsPublic = false`, what should a visitor see at `/u/[username]`?
**Answer:** Option (a) — show avatar + banner + username normally, but replace the tabs/stats area with a "This profile is private" card (backup approach). Non-existent usernames use a 404 page — reuse/adapt the not-found component from `backup/features/profile/components/not-found.tsx`.

**Q6:** The `ActivityLog` table captures all user actions. For the public Activity tab, which action types should be shown?
**Answer:** Owner sees ALL their own activity (full history). Non-owners see only social/purchase-type events (e.g. "followed X", "bought at store Y") — not internal/auth/billing events.

**Q7:** If someone not logged in visits `/u/[username]` and clicks Follow, should they be redirected to `/login?redirect=...` or shown a prompt?
**Answer:** Option (a) — redirect to `/login?redirect=...` to return after login (same pattern as the order signup redirect flow already built).

**Q8:** Should clicking the follower/following stat counter open a list, or just show the count?
**Answer:** Open a drawer (better UX than a dialog) listing those users with links to their public profiles.

**Q9 (scope):** Are follow-request flows, notification emails on follow, and gamification out of scope?
**Answer:** Gamification and notification emails are out of scope. Follow-request flow IS in scope (see follow-up for details).

---

### Follow-up Questions

**Follow-up 1:** Follow-request flow specifics — who requires approval, where does the owner manage requests, what does the pending state look like, and should this be included or deferred?

**Answer:**
- **Who requires approval:** Only profiles with `profileIsPublic = false`. Public profiles get instant follow (no approval needed).
- **Where the owner manages requests:** Option (c) — a notification-style button/badge on the profile header, no separate page for V1. This is the seed of a **global notification system** for the whole Lanzate app (profile follows, store events, order updates, etc.). The existing `/profile` settings sidebar already has a "Notificaciones" section marked "coming soon" — future notification preferences/config will live there. The notification bell component must be designed as a global component (not profile-specific) so it can be moved to the main app header in future sprints.
- **Pending state on requester side:** Follow button changes to "Solicitud enviada" (disabled) while pending. On acceptance it switches to "Siguiendo".
- **Owner side:** Accept/Reject buttons inline for each pending request in the notification popover/drawer.
- **Include or defer:** Preference is to include it all in this sprint. If implementation reveals it's too complex to do well, defer the follow-request flow to the next sprint and preserve full decision context in the roadmap/memory.

---

### Existing Code to Reference

**Similar Features Identified:**
- Feature: Private profile header visual — Path: `features/profile/components/profile-header-visual.tsx`
  - Reuse: the MediaSelectorDialog + EntityBanner wiring for avatar and banner editing on own profile
- Feature: Profile avatar/banner actions — Path: `features/profile/actions/update-avatar.action.ts`, `features/profile/actions/update-banner.action.ts`
  - Reuse: same server actions called from the public profile when editing own avatar/banner
- Feature: Activity log — Path: `features/activity-log/`
  - Reuse: `get-activity-logs.data.ts`, `activity-log-card-*.tsx`, filtering utilities for the Activity tab
- Feature: Global stat tile — Path: `features/global/components/stat-tile/stat-tile.tsx`
  - Reuse: for rendering follower/following/likes count stats
- Feature: Backup public profile — Path: `backup/features/profile/components/public-profile-client.tsx`, `backup/features/profile/components/profile-info.tsx`, `backup/features/profile/components/profile-tabs.tsx`
  - Reference: adapt visual structure and layout to current design system (shadcn/ui, Tailwind, EntityBanner); discard gamification, dark-mode-specific color classes, and integer-ID patterns
- Feature: Order signup redirect — Path: existing redirect logic in the orders/signup flow
  - Reuse: the `/login?redirect=...` pattern for unauthenticated follow button clicks
- Feature: Existing not-found page — Path: `backup/features/profile/components/not-found.tsx`
  - Reuse: adapt as the `/u/[username]` not-found state

---

## Visual Assets

No visual assets provided. Adapt the backup UI from `backup/features/profile/` to match current Lanzate design patterns (shadcn/ui components, Tailwind, existing `EntityBanner` + `MediaSelectorDialog`).

---

## Requirements Summary

### Functional Requirements

**Public Profile Page (`/u/[username]`):**
- Route lives at `app/[locale]/(public)/u/[username]/page.tsx` (publicly accessible, no auth required to view)
- Server renders profile data via a single query (user + follow status for current viewer)
- Generates OpenGraph metadata: title `{displayName ?? username} (@{username})`, description from `profileBio`, image from `avatarUrl`
- Non-existent username returns a not-found state (adapt `backup/features/profile/components/not-found.tsx`)

**Profile Header Section:**
- Reuses `EntityBanner` (avatar inside, cover/banner) from `features/global/components/entity-banner/`
- Shows: avatar, banner, `displayName` (falling back to `username`), `@username`, `profileBio`, `location` (if `showLocation = true`), "member since" date
- When viewer is the profile owner:
  - Avatar and banner are editable via the existing `MediaSelectorDialog` + `updateAvatarAction` / `updateBannerAction`
  - "Editar perfil" button opens a dialog to edit `displayName`, `profileBio`, `location`, and privacy toggles (`profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`)
  - A notification bell/badge button appears showing the count of pending follow requests (only visible on own profile in V1; global component designed for future app-wide use)
- When viewer is another logged-in user: Follow / Unfollow / "Solicitud enviada" button
- When viewer is unauthenticated: Follow button redirects to `/login?redirect=/u/[username]`

**Follow System:**
- **Public profiles** (`profileIsPublic = true`): follow is instant — creates a `UserFollow` record with `status = ACCEPTED` immediately
- **Private profiles** (`profileIsPublic = false`): follow creates a `UserFollow` record with `status = PENDING`; profile owner must accept or reject
- Clicking "Siguiendo" (on a public profile) toggles to unfollow — deletes the `UserFollow` record
- Follow counts update optimistically on the client; roll back on server error

**Follow-Request Management (private profiles only):**
- Notification bell on profile header shows badge with pending request count
- Clicking opens a popover or bottom drawer listing each pending request with: requester avatar, `@username` (linked to their public profile), Accept and Reject buttons
- On Accept: `UserFollow.status` → `ACCEPTED`; count increments for both parties
- On Reject: `UserFollow` record deleted or set to `REJECTED`
- The `NotificationBell` component lives in `features/global/components/notification-bell/` (global, not profile-specific) so it can be reused in the main app header in a future sprint

**Followers / Following Drawers:**
- Clicking the "X seguidores" stat opens a right-side drawer listing follower users (avatar, `displayName`/`@username`, link to their `/u/[username]`)
- Clicking "X siguiendo" stat opens equivalent drawer for accounts the user follows
- Both drawers show only `ACCEPTED` follow relationships

**Private Profile State:**
- When `profileIsPublic = false` and the viewer is neither the owner nor an accepted follower: show the full banner/avatar/username header but replace the stats and tabs area with a "Perfil privado" card (lock icon, explanation, option to send a follow request or log in)
- The owner always sees their own full profile regardless of `profileIsPublic`
- Accepted followers see the full profile content

**Profile Tabs (content area):**
- Tab 1 — Actividad:
  - Owner: full activity history from `ActivityLog`
  - Non-owner / public: only social/purchase events (e.g. actions related to store follows, product purchases, store creation) — not auth/billing/admin events
  - Reuses existing `activity-log` feature components and data queries with an added filter parameter
- Tab 2 — Me gusta:
  - Lists products the user has liked via the new `ProductLike` model
  - Shows product card with store info and link to the storefront product
  - Visibility controlled by `showLikedProducts` flag; if hidden and not own profile, shows placeholder
- Tab 3 — Comentarios:
  - "Próximamente" placeholder for V1 (no `ProductComment` model exists yet)
  - Visibility toggle `showComments` stored in schema for future use

**Stats Card (below header or in sidebar on desktop):**
- Seguidores count (ACCEPTED followers)
- Siguiendo count (ACCEPTED follows)
- Me gusta count (total `ProductLike` records for the user)
- Miembro desde (formatted `createdAt`)
- Clicking seguidores/siguiendo opens respective drawers

**Private Profile Settings (`/profile` page additions):**
- New "Perfil público" section added to the existing `/profile` settings page
- Fields: `displayName` (text input), `username` (text input with uniqueness validation), `profileBio` (textarea, max 500 chars), `location` (text input)
- Privacy toggles: `profileIsPublic`, `showActivity`, `showLocation`, `showLikedProducts`, `showComments`
- Username change validates uniqueness in real-time (debounced check) and shows clear error if taken

---

### Schema Changes Required (new migration)

**Modify `User` model:**
- Add `@unique` to `username` field
- Add `displayName String? @map("display_name")`
- Add `profileBio String? @map("profile_bio") @db.Text`
- Add `location String? @map("location")`
- Add `profileIsPublic Boolean @default(true) @map("profile_is_public")`
- Add `showActivity Boolean @default(true) @map("show_activity")`
- Add `showLocation Boolean @default(true) @map("show_location")`
- Add `showLikedProducts Boolean @default(true) @map("show_liked_products")`
- Add `showComments Boolean @default(true) @map("show_comments")`
- Add relations: `followedBy UserFollow[] @relation("user_following")`, `following UserFollow[] @relation("user_follows")`, `productLikes ProductLike[]`

**New `UserFollow` model:**
- Fields: `id`, `followerId`, `followingId`, `status` (enum: PENDING | ACCEPTED | REJECTED, default ACCEPTED for public profiles), `createdAt`, `updatedAt`
- Unique constraint: `@@unique([followerId, followingId])`
- Indexes on `followerId`, `followingId`, `status`

**New `ProductLike` model:**
- Fields: `id`, `userId`, `productId`, `createdAt`
- Unique constraint: `@@unique([userId, productId])`
- Indexes on `userId`, `productId`

**New enum `FollowStatus`:** `PENDING`, `ACCEPTED`, `REJECTED`

---

### Reusability Opportunities

- `EntityBanner` + `MediaSelectorDialog`: reuse as-is for own-profile avatar/banner editing on the public page
- `updateAvatarAction` / `updateBannerAction` from `features/profile/actions/`: call directly from new feature
- `ActivityLog` data and UI components from `features/activity-log/`: extend with a visibility filter param
- `StatTile` from `features/global/components/stat-tile/`: use for follower/following/likes counters
- `/login?redirect=...` redirect pattern: reuse same approach as the order claim flow
- Backup `public-profile-client.tsx` layout (2-column desktop grid: stats sidebar + tabs main): adapt structure, replace custom dark components with current shadcn/ui primitives and Tailwind design tokens

---

### Scope Boundaries

**In Scope:**
- Public profile page at `/u/[username]` with header, stats, and tabs
- Follow / unfollow for public profiles (instant, no approval)
- Follow-request flow for private profiles (PENDING state, notification bell, accept/reject)
- Global `NotificationBell` component (designed for future app-wide reuse, wired to follow requests for V1)
- Followers and following drawers
- Activity tab with owner vs. non-owner visibility logic
- Likes tab backed by new `ProductLike` model
- Comments tab as "coming soon" placeholder
- "Editar perfil" dialog on `/u/[username]` for own profile (displayName, bio, location, privacy toggles)
- New "Perfil público" section in `/profile` settings (same fields + username editing)
- `displayName` field added to User schema
- `username` made unique in schema + username editing UI in `/profile`
- New `UserFollow` and `ProductLike` Prisma models + migration
- OpenGraph metadata for the public profile page
- Not-found page for invalid usernames

**Out of Scope:**
- Email/push notifications when a follow is received or accepted
- Gamification (points, levels, badges, challenges) from backup
- Follow-request notifications beyond the in-page notification bell
- Comments tab implementation (no `ProductComment` model yet)
- Storefront-level reviews or ratings
- Full global notification center UI (beyond the notification bell shell)
- Notification preferences page (`/profile/notifications` remains "coming soon")
- Profile deletion or anonymization changes
- GDPR/cleanup flows for follow data

**Deferred (if follow-request flow proves too complex):**
- Follow-request flow (PENDING status, accept/reject, notification bell) can be deferred to a dedicated next sprint. If deferred, save full context (schema design, component plan, notification architecture decision) to `project_sprint4_plan.md` memory and `roadmap.md` so it can be implemented coherently — not as an afterthought.

---

### Technical Considerations

- Feature module: create new `features/user-profile/` directory (separate from `features/profile/` which handles private account settings), following existing feature-based architecture
- Route group: `app/[locale]/(public)/u/[username]/` within the existing `(public)` route group
- The page is a Server Component; follow status for the current viewer is fetched server-side to avoid layout shift (single query pattern as in the backup)
- The `NotificationBell` component must be placed in `features/global/components/notification-bell/` — not inside `features/user-profile/` — to support future app-wide placement in the main layout header
- Username uniqueness migration: if existing users already have colliding usernames (generated from email prefixes), the migration must handle this before adding the `@unique` constraint (e.g. append a numeric suffix to duplicates)
- Activity tab filter: add a `visibilityScope` parameter (`'owner' | 'public'`) to the existing `get-activity-logs.data.ts` query to filter out sensitive action types for public viewers
- `ProfileIsPublic` defaults to `true` for all existing users in the migration (non-breaking)
- All follow toggle actions should use server actions following the existing patterns in `features/profile/actions/`
- Tabs use shadcn/ui `Tabs` component (not the dark-styled backup version)
- Drawer for followers/following uses shadcn/ui `Drawer` (consistent with existing sidebar drawers → Drawer on mobile, same component on desktop)
