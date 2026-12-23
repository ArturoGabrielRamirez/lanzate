import type { AvatarProps } from "@/features/global/types/avatar.types"
import type { CropCoords } from "@/features/global/types/media.types"

export type EntityBannerSize = "base" | "lg"
export type EntityBannerAvatarPosition = "inside" | "overlap-bottom"

export interface EntityBannerProps extends React.HTMLAttributes<HTMLDivElement> {
    showAvatar?: boolean
    avatar?: AvatarProps
    avatarSrc?: string
    avatarAlt?: string
    avatarFallback?: React.ReactNode
    size?: EntityBannerSize
    autoCompactOnScroll?: boolean
    compactOnScrollThreshold?: number
    onCompactChange?: (isCompact: boolean) => void
    avatarPosition?: EntityBannerAvatarPosition
    title?: string
    description?: string
    titleNode?: React.ReactNode
    descriptionNode?: React.ReactNode
    actions?: React.ReactNode
    contentClassName?: string
    actionsClassName?: string
    bannerClassName?: string
    innerClassName?: string
    /** Renders the film-grain noise overlay on the banner shell. Defaults to true. */
    grainy?: boolean
    coverSrc?: string
    coverAlt?: string
    onEditAvatar?: () => void
    onEditCover?: () => void
    /** Crop coordinates for the cover/banner image. Applied as inline CSS transform. */
    coverCropCoords?: CropCoords
    /** Crop coordinates for the avatar image within the banner. Applied as inline CSS transform. */
    avatarCropCoords?: CropCoords
}
