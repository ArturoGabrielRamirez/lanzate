import { cn } from '@/features/shadcn/utils/cn'

interface MpLogoProps {
  className?: string
  size?: number
}

/** MercadoPago brand logomark — inline SVG, no external fetch. */
export function MpLogo({ className, size = 24 }: MpLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(className)}
      aria-label="MercadoPago"
    >
      <rect width="32" height="32" rx="8" fill="#009EE3" />
      <text
        x="16"
        y="22"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontWeight="700"
        fontSize="13"
        fill="white"
        letterSpacing="-0.5"
      >
        mp
      </text>
    </svg>
  )
}
