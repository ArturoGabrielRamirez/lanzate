function GooeyFilter({
  id = "goo-filter",
  strength = 10,
  grainy = false,
  grainOpacity = 0.08,
  shadow = false,
  shadowDx = 0,
  shadowDy = 4,
  shadowBlur = 12,
  shadowOpacity = 0.15,
}: {
  id?: string
  strength?: number
  grainy?: boolean
  grainOpacity?: number
  shadow?: boolean
  shadowDx?: number
  shadowDy?: number
  shadowBlur?: number
  shadowOpacity?: number
}) {
  return (
    <svg className="hidden absolute">
      <defs>
        <filter id={id} colorInterpolationFilters="sRGB" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur
            in="SourceGraphic"
            stdDeviation={strength}
            result="blur"
          />
          <feColorMatrix
            in="blur"
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
            result="goo"
          />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" result="composite" />
          {grainy && (
            <>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.85"
                numOctaves="4"
                stitchTiles="stitch"
                result="noise"
              />
              <feColorMatrix
                in="noise"
                type="saturate"
                values="0"
                result="grayNoise"
              />
              <feComponentTransfer in="grayNoise" result="fadedNoise">
                <feFuncA type="linear" slope={grainOpacity} />
              </feComponentTransfer>
              <feBlend in="composite" in2="fadedNoise" mode="overlay" result="blended" />
              <feComposite in="blended" in2="composite" operator="in" result="composite" />
            </>
          )}
          {shadow && (
            <feDropShadow
              in="composite"
              dx={shadowDx}
              dy={shadowDy}
              stdDeviation={shadowBlur}
              floodOpacity={shadowOpacity}
            />
          )}
        </filter>
      </defs>
    </svg>
  )
}

export { GooeyFilter }
