import type { ReactNode } from 'react';

interface UseFirstTimeGuideBaseArgs {
  /** Which guide (one of `GUIDE_IDS`). Its flag is `guide-<guideId>`. */
  guideId: string;
  /** Computed by the caller from data already on the page (store count, product count...). */
  eligible: boolean;
}

export type UseFirstTimeGuideArgs = UseFirstTimeGuideBaseArgs &
  (
    | { overlay?: false; priority?: never }
    | {
        /** True for guides that cover the screen: they go through the guide manager (one at a time). */
        overlay: true;
        /** Turn priority in the manager (lowest wins). Required: there is no safe default. */
        priority: number;
      }
  );

export interface UseFirstTimeGuideResult {
  /** True only when the guide is ready, eligible, not seen and (if overlay) it has the turn. */
  shouldShow: boolean;
  /** The only thing that writes the "already seen" flag. */
  dismiss: () => void;
  /** Clears the flag (and every other component of the same guide hears about it). */
  reset: () => void;
  /** False on the server and on the first client render, so nothing is drawn before mounting. */
  isReady: boolean;
}

export interface GuideManagerContextValue {
  /** Id of the guide that has the turn, or null. */
  activeId: string | null;
  /** Asks for the turn. The lowest priority number wins; ties go to whoever came first. Idempotent per id. */
  claim: (id: string, priority: number) => void;
  /** Gives the turn back (also drops a claim that was never granted). */
  release: (id: string) => void;
}

export interface GuideDialogPrimaryAction {
  label: string;
  /** Runs AFTER the dialog closed (the dialog calls `onDismiss` first), so it may open another one. */
  onClick: () => void;
}

export interface GuideDialogProps {
  /** `shouldShow` of the guide's `useFirstTimeGuide`. */
  open: boolean;
  /** `dismiss` of the guide: called when the dialog closes by Esc, the X, a click outside or a button. */
  onDismiss: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  primaryAction?: GuideDialogPrimaryAction;
  /** Overrides the "Not now" label. */
  dismissLabel?: string;
  /** Wider dialog on desktop (for a side illustration next to the content). The phone drawer is unchanged. */
  wide?: boolean;
  /** Lets the caller stop Radix from returning the focus to the trigger (`event.preventDefault()`). */
  onCloseAutoFocus?: (event: Event) => void;
}

/** Which concept a `ConceptExplainer` draws. */
export type ConceptVariant = 'storeBranch' | 'productVariants' | 'productSimple';

export interface ConceptExplainerProps {
  variant: ConceptVariant;
  /** `full` for the card and screens, `compact` for the "?" panel. Both show the same hints today. */
  size?: 'full' | 'compact';
}

/** What the "?" panel explains: one diagram (`storeBranch`) or the two tabs of product vs variant (`productModel`). */
export type ConceptHelpVariant = 'storeBranch' | 'productModel';

export interface ConceptHelpToggleProps {
  /** Accessible name of the "?" button. */
  label: string;
}

export interface ConceptHelpPanelProps {
  variant: ConceptHelpVariant;
}

export interface StoreCreatedInfo {
  name: string;
  subdomain: string;
}

export interface StoreCreatedGuideContextValue {
  /** Takes the turn in the guide manager BEFORE the store is created, so no tour starts on top of the screen. */
  reserveStoreCreated: () => void;
  /** Gives the reserved turn back (the action failed). */
  cancelStoreCreated: () => void;
  /** Opens the "your store is ready" screen (the turn was already reserved). */
  showStoreCreated: (store: StoreCreatedInfo) => void;
  /**
   * Keeps the turn until the route changes from the one it had now, or until the safety timeout.
   * For callers that are about to navigate away on their own.
   */
  releaseOnNavigation: () => void;
}
