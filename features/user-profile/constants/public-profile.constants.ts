import type { Prisma } from '@prisma/client';

/**
 * Route patterns for revalidatePath. They carry the `[locale]` segment like the rest of the app does
 * (`/u/${username}` alone does not match `/en/u/${username}`), and the profile page is one route for every user.
 */
export const PUBLIC_PROFILE_REVALIDATE_PATH = '/[locale]/u/[username]';
export const PROFILE_SETTINGS_REVALIDATE_PATH = '/[locale]/(private)/profile';

/**
 * What a public profile page may read about a user, and so what may travel to the browser.
 *
 * An explicit list on purpose: the page hands this object to client components, and a whole `User` row
 * carries the email, the account-deletion data (IP, user agent, reason, dates) and more that no visitor
 * should receive. Add a field here only if every visitor may see it.
 */
export const publicProfileUserSelect = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  bannerUrl: true,
  profileBio: true,
  location: true,
  showLocation: true,
  profileIsPublic: true,
  showActivity: true,
  showLikedProducts: true,
  showComments: true,
  createdAt: true,
  isAnonymized: true,
  _count: {
    select: {
      followedBy: { where: { status: 'ACCEPTED' } },
      following: { where: { status: 'ACCEPTED' } },
      productLikes: true,
      storeLikes: true,
    },
  },
} satisfies Prisma.UserSelect;
