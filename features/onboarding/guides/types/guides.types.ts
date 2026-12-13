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
export type ConceptVariant = 'storeBranch';

export interface ConceptExplainerProps {
  variant: ConceptVariant;
}

/** One of the three parts of the store model diagram; the tour lights them in this order. */
export type StoreModelPart = 'store' | 'branch' | 'register';

/** One of the six things a branch holds, each with its spot and its own hint. */
export type StoreModelBranchItem = 'address' | 'hours' | 'stock' | 'delivery' | 'pickup' | 'counter';

export interface PanaSpotProps {
  className?: string;
}

export interface PanaSpotTileProps {
  children: ReactNode;
  /** `md` for the main card (store, product), `sm` for the spots below, `xs` inside a variant box. */
  size?: 'xs' | 'sm' | 'md';
  /** Coral outline: marks the one that is always on (the counter). */
  highlighted?: boolean;
}

export interface StoreModelBranchItemConfig {
  key: StoreModelBranchItem;
  Spot: (props: PanaSpotProps) => ReactNode;
}

/** One dashed line of a concept diagram: it goes down from the trunk to `x` (0..100 of the width). */
export interface ConnectorBranch {
  key: string;
  x: number;
  lit: boolean;
  /** Tailwind stroke class while lit (`stroke-primary`, `stroke-muted-foreground`). */
  stroke: string;
}

export interface ConnectorLinesProps {
  trunk: { lit: boolean; stroke: string };
  branches: ConnectorBranch[];
  /** The lit lines run (dashes moving); off with reduced motion and while the tour is paused. */
  moving: boolean;
}

export interface ConceptCaptionProps {
  title?: string | null;
  body: string;
  /** Announce changes to screen readers (off while the tour runs by itself). */
  live: boolean;
}

/** One step of the product model tour, in order. */
export type ProductModelStep = 'product' | 'simple' | 'size' | 'color' | 'sale';

/** The two options of the sample product; each one, turned on, splits the variants. */
export type ProductModelOption = 'size' | 'color';

/** One variant of the sample product: a combination of the options that are on (or the single one). */
export interface ProductModelVariant {
  /** Stable key (`single`, `S`, `red`, `S-red`...). */
  key: string;
  /** Label parts, already translated by the caller: `S · Rojo`. */
  label: string;
  /** Color of the swatch when the variant has a color. */
  swatch?: string;
  price: number;
  stock: number;
}

/** What the "?" panel explains: the store model (`storeBranch`) or the product model (`productModel`). */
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
