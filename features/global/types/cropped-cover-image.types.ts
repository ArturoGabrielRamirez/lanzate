import type { CropCoords } from "@/features/global/types/media.types"

export interface CroppedCoverImageProps {
    src: string
    alt: string
    /** Crop window stored for the image (fractions of the natural image). Without it the image just covers its container. */
    cropCoords?: CropCoords | null
    className?: string
    priority?: boolean
}
