/**
 * Media Selector Type Definitions
 *
 * Centralised types for the MediaSelectorDialog and related
 * avatar / banner selection components.
 *
 * All components must import from this file — no inline types allowed.
 */

/** Source kinds available for avatar selection. */
export type AvatarSource = 'uploaded' | 'oauth' | 'dicebear'

/** Source kinds available for banner selection. */
export type BannerSource = 'uploaded' | 'preset'

/** Which picker mode the MediaSelectorDialog is operating in. */
export type MediaSelectorMode = 'avatar' | 'banner'

/** Props for the internal SelectableTile sub-component in MediaSelectorDialog. */
export interface SelectableTileProps {
  url: string
  alt: string
  isSelected: boolean
  isAvatar?: boolean
  onSelect: (url: string) => void
  onDelete?: (url: string) => void
  deleting?: boolean
}

/**
 * Props for the MediaSelectorDialog component.
 *
 * The dialog is controlled from the outside: the parent holds the open state
 * and receives the selected URL through the `onSelect` callback.
 */
export interface MediaSelectorDialogProps {
  /** Whether the dialog is visible. */
  open: boolean
  /** Called when the dialog requests a visibility change (e.g. user closes it). */
  onOpenChange: (open: boolean) => void
  /** Determines which preset gallery and upload bucket are used. */
  mode: MediaSelectorMode
  /** The authenticated user's database id (used as entityId for uploads). */
  userId: string
  /** The user's email address — used as seed for DiceBear avatar URLs. */
  userEmail: string
  /**
   * OAuth profile picture URL (from Supabase user_metadata.avatar_url).
   * Only relevant when mode === 'avatar'. Shown first in the Gallery tab.
   */
  oauthAvatarUrl?: string | null
  /**
   * Currently active avatar or banner URL.
   * Highlighted in the grid if it matches an item.
   */
  currentUrl?: string | null
  /**
   * Invoked once the user confirms a selection.
   * The parent is responsible for calling the appropriate update action.
   */
  onSelect: (url: string) => void
}
