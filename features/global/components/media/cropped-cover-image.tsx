"use client"

import Image from "next/image"
import { useState } from "react"

import type { CroppedCoverImageProps } from "@/features/global/types/cropped-cover-image.types"
import {
    COVER_CONTAINER_STYLE,
    getCoverFrameStyle,
    getCropAspect,
    getCropStyle,
} from "@/features/global/utils/media/crop-css"
import { cn } from "@/features/shadcn/utils/cn"

interface NaturalSize {
    width: number
    height: number
}

/**
 * An image with its stored crop, filling the whole box of its parent like `object-fit: cover`
 * and never deformed.
 *
 * `getCropStyle` stretches the crop window to the shape of whatever element holds the image, which
 * is only right when that element has the same shape as the window. A store banner is a thin band
 * (~17:1 on a wide screen) and its crop is 3:1, so it came out ~6 times stretched. Here the image
 * goes inside a frame that has the shape of the crop window (measured from the natural size of the
 * image) and covers the parent, so the crop is shown whole in its own shape and what does not fit
 * the parent is clipped. The parent only has to be positioned and have a size.
 *
 * Without crop coordinates it is a plain `object-cover` image.
 */
function CroppedCoverImage({ src, alt, cropCoords, className, priority }: CroppedCoverImageProps) {
    const [natural, setNatural] = useState<NaturalSize | null>(null)

    if (!cropCoords) {
        return <Image src={src} alt={alt} fill priority={priority} className={cn("object-cover", className)} />
    }

    const aspect = natural ? getCropAspect(cropCoords, natural.width, natural.height) : undefined

    return (
        <div className="absolute inset-0 overflow-hidden" style={COVER_CONTAINER_STYLE}>
            <div style={aspect ? getCoverFrameStyle(aspect) : { position: "absolute", inset: 0, visibility: "hidden" }}>
                <Image
                    src={src}
                    alt={alt}
                    fill
                    priority={priority}
                    className={className}
                    style={getCropStyle(cropCoords)}
                    onLoad={(event) => {
                        const { naturalWidth, naturalHeight } = event.currentTarget
                        setNatural({ width: naturalWidth, height: naturalHeight })
                    }}
                />
            </div>
        </div>
    )
}

export { CroppedCoverImage }
