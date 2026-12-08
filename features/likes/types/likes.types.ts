/** What a like toggle answers: the new state and the total of likes the target has now. */
export interface ToggleLikeResult {
  liked: boolean;
  count: number;
}

/** Outcome of the write: a like created, a like removed, or a new like that is not allowed. */
export type ToggleLikeOutcome = 'liked' | 'unliked' | 'blocked';

/** What the service needs to know about a variant to decide whether a new like is allowed. */
export interface LikeableVariant {
  id: string;
  productId: string;
  storeId: string;
  /** Visible to the public: not archived, its product active and not deleted, and its store open, enabled and with the storefront on */
  isAvailable: boolean;
  /** The user owns the store or is one of its active employees */
  isStoreStaff: boolean;
}

export interface LikeableStore {
  id: string;
  isAvailable: boolean;
  isStoreStaff: boolean;
}

/** What the storefront needs to draw its hearts: who is looking, and what they already liked in this store. */
export interface MyStoreLikes {
  authenticated: boolean;
  variantIds: string[];
  storeLiked: boolean;
}
