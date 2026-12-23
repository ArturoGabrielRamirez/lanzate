/**
 * Likes Messages Constants
 *
 * next-intl translation keys returned by the like actions; the client shows them with t(result.message).
 */

export const LIKES_SUCCESS_MESSAGES = {
  LIKED: 'likes.success.liked',
  UNLIKED: 'likes.success.unliked',
  LOADED: 'likes.success.loaded',
} as const;

export const LIKES_ERROR_MESSAGES = {
  NOT_AUTHENTICATED: 'likes.errors.notAuthenticated',
  ACCOUNT_ANONYMIZED: 'likes.errors.accountAnonymized',
  PRODUCT_NOT_FOUND: 'likes.errors.productNotFound',
  STORE_NOT_FOUND: 'likes.errors.storeNotFound',
  /** A new like on a product or store that is not visible to the public (paused, closed, draft, archived) */
  NOT_AVAILABLE: 'likes.errors.notAvailable',
  /** The owner and the active employees of a store cannot like it or its products */
  OWN_STORE: 'likes.errors.ownStore',
} as const;
