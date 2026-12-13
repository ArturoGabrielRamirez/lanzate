import { PANA_COLORS as C, PANA_SPOT_TILE_CLASSNAME, PANA_SPOT_TILE_SIZE_CLASSNAME } from '@/features/onboarding/guides/constants/pana-spots.constants';
import type { PanaSpotProps, PanaSpotTileProps } from '@/features/onboarding/guides/types/guides.types';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Small flat drawings in the style of the "Pana" illustrations (dark ink, coral, slate, light grays),
 * made for the concept diagrams. Each one is a 48x48 viewBox and decorative: the name and the hint
 * next to it are the accessible text.
 */

export function StoreSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect x="8" y="10" width="32" height="4" fill={C.ink} />
      <rect x="8" y="20" width="32" height="22" fill={C.gray} />
      <rect x="6" y="14" width="36" height="7" fill={C.white} />
      <rect x="6" y="14" width="6" height="7" fill={C.coral} />
      <rect x="18" y="14" width="6" height="7" fill={C.coral} />
      <rect x="30" y="14" width="6" height="7" fill={C.coral} />
      <rect x="12" y="26" width="10" height="9" fill={C.white} />
      <rect x="26" y="28" width="9" height="14" fill={C.ink} />
      <rect x="4" y="42" width="40" height="2" fill={C.ink} />
    </svg>
  );
}

export function AddressSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path d="M5 14l12-4 14 4 12-4v26l-12 4-14-4-12 4z" fill={C.gray} />
      <path d="M17 10v26M31 14v26" stroke={C.midGray} strokeWidth="1.5" />
      <path d="M24 30c-6-7-9-11-9-15a9 9 0 0 1 18 0c0 4-3 8-9 15z" fill={C.coral} />
      <circle cx="24" cy="15" r="3.5" fill={C.white} />
      <ellipse cx="24" cy="33" rx="5" ry="1.5" fill={C.ink} opacity=".5" />
    </svg>
  );
}

export function HoursSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <circle cx="24" cy="24" r="15" fill={C.white} stroke={C.ink} strokeWidth="3" />
      <path d="M24 24V14M24 24h7" stroke={C.ink} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="24" cy="24" r="2.2" fill={C.coral} />
    </svg>
  );
}

export function StockSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect x="10" y="8" width="3" height="35" fill={C.slate} />
      <rect x="35" y="8" width="3" height="35" fill={C.slate} />
      <rect x="10" y="18" width="28" height="2" fill={C.slate} />
      <rect x="10" y="30" width="28" height="2" fill={C.slate} />
      <rect x="10" y="41" width="28" height="2" fill={C.slate} />
      <rect x="14" y="10" width="8" height="8" fill={C.coral} />
      <rect x="24" y="12" width="8" height="6" fill={C.midGray} />
      <rect x="15" y="22" width="10" height="8" fill={C.ink} />
      <rect x="27" y="24" width="7" height="6" fill={C.coral} />
      <rect x="14" y="34" width="7" height="7" fill={C.midGray} />
      <rect x="23" y="33" width="10" height="8" fill={C.coral} />
    </svg>
  );
}

export function DeliverySpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect x="7" y="13" width="15" height="12" fill={C.coral} />
      <rect x="11" y="17" width="7" height="2" fill={C.white} />
      <path d="M5 32l6-7h17l6 7z" fill={C.slate} />
      <path d="M30 25l5-10" stroke={C.ink} strokeWidth="2.5" />
      <circle cx="11" cy="36" r="6" fill={C.ink} />
      <circle cx="11" cy="36" r="2" fill={C.white} />
      <circle cx="37" cy="36" r="6" fill={C.ink} />
      <circle cx="37" cy="36" r="2" fill={C.white} />
    </svg>
  );
}

export function PickupSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path d="M12 18h24l-2 24H14z" fill={C.gray} />
      <path d="M18 18c0-9 12-9 12 0" stroke={C.ink} strokeWidth="2.5" fill="none" />
      <rect x="19" y="26" width="10" height="6" fill={C.coral} />
    </svg>
  );
}

export function CounterSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect x="8" y="8" width="30" height="21" rx="2" fill={C.ink} />
      <rect x="10" y="10" width="26" height="17" fill={C.white} />
      <rect x="12" y="12" width="7" height="6" fill={C.coral} />
      <rect x="21" y="12" width="7" height="6" fill={C.gray} />
      <rect x="12" y="20" width="16" height="4" fill={C.gray} />
      <path d="M19 29h8l3 11H16z" fill={C.slate} />
      <rect x="31" y="27" width="13" height="9" rx="1.5" fill={C.coral} transform="rotate(-12 37 31)" />
    </svg>
  );
}

export function RegisterSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect x="14" y="5" width="16" height="10" rx="1.5" fill={C.ink} />
      <rect x="16" y="7" width="12" height="6" fill={C.white} />
      <rect x="20" y="15" width="4" height="5" fill={C.ink} />
      <path d="M8 20h30l3 14H5z" fill={C.slate} />
      {[14, 19, 24].map((x) => (
        <g key={x}>
          <circle cx={x} cy="25" r="1.4" fill={C.white} />
          <circle cx={x} cy="29" r="1.4" fill={C.white} />
        </g>
      ))}
      <rect x="29" y="24" width="7" height="6" fill={C.coral} />
      <rect x="4" y="34" width="38" height="8" fill={C.ink} />
      <rect x="14" y="31" width="14" height="5" fill={C.coral} />
      <circle cx="40" cy="11" r="4" fill={C.coral} />
    </svg>
  );
}

export function TshirtSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path d="M16 9l-10 6 4 8 5-2v19h18V21l5 2 4-8-10-6c-2 3-5 4-8 4s-6-1-8-4z" fill={C.coral} />
      <path d="M16 9c2 3 5 4 8 4s6-1 8-4" stroke={C.ink} strokeWidth="2" fill="none" />
      <path d="M15 21v4M33 21v4" stroke={C.ink} strokeWidth="1.5" opacity=".4" />
      <rect x="20" y="27" width="8" height="2" fill={C.white} opacity=".7" />
    </svg>
  );
}

/** A closed cardboard box: the single variant, the one Lanzate creates by itself. */
export function VariantBoxSpot({ className }: PanaSpotProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path d="M8 16l16-8 16 8v18l-16 8-16-8z" fill={C.cardboard} />
      <path d="M8 16l16 8 16-8M24 24v18" stroke={C.cardboardDark} strokeWidth="1.5" fill="none" />
      <path d="M16 12l16 8v6" stroke={C.white} strokeWidth="3" fill="none" opacity=".7" />
    </svg>
  );
}

/** The light square a spot sits on (the paper of the illustration), in both themes. */
export function PanaSpotTile({ children, size = 'sm', highlighted = false }: PanaSpotTileProps) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md',
        PANA_SPOT_TILE_CLASSNAME,
        PANA_SPOT_TILE_SIZE_CLASSNAME[size],
        highlighted && 'outline-2 outline-offset-2 outline-primary',
      )}
    >
      {children}
    </div>
  );
}
