/**
 * User Public Profile Not-Found Page
 *
 * Next.js route segment not-found.tsx.
 * Rendered automatically when the page Server Component calls notFound()
 * (triggered when getPublicProfileData returns null for a non-existent username).
 *
 * Delegates rendering to UserProfileNotFound, which adapts the backup
 * not-found component using shadcn/ui Card and standard Tailwind tokens
 * (no dark-mode hardcoded classes).
 */

import { UserProfileNotFound } from '@/features/user-profile/components/user-profile-not-found';

export default function UserNotFound() {
  return <UserProfileNotFound />;
}
