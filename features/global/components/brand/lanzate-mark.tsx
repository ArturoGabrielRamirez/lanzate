import type { ImgHTMLAttributes } from "react"

/**
 * Full Lanzate badge (rounded square + mark). References the SVG in
 * public/brand/ directly so design updates to that file don't require
 * a matching code change — see public/brand/ for the other color
 * variants kept as source assets.
 */
function LanzateMark(props: ImgHTMLAttributes<HTMLImageElement>) {
    return (
        <img
            src="/brand/lanzate-icon-primary-white.svg"
            alt="Lanzate"
            {...props}
        />
    )
}

export { LanzateMark }
