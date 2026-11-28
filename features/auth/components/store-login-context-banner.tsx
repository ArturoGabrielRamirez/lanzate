import type { StoreLoginContextData } from '@/features/auth/types/store-session.types';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { Title } from '@/features/global/components/typography/title/title';
import type { CropCoords } from '@/features/global/types/media.types';

interface StoreLoginContextBannerProps {
  context: StoreLoginContextData;
  /** Already translated: "Signing in to {store}" */
  label: string;
}

/** Store.logoCrop is free JSON in the database: keep it only when it has the crop shape */
function toCropCoords(value: unknown): CropCoords | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  if (
    typeof v.x !== 'number' ||
    typeof v.y !== 'number' ||
    typeof v.width !== 'number' ||
    typeof v.height !== 'number' ||
    typeof v.scale !== 'number'
  ) {
    return undefined;
  }
  return { x: v.x, y: v.y, width: v.width, height: v.height, scale: v.scale };
}

/**
 * Store Login Context Banner
 *
 * Logo and name of the store the person is signing in for. Plain text only:
 * the store name is never rendered as HTML.
 */
export function StoreLoginContextBanner({ context, label }: StoreLoginContextBannerProps) {
  return (
    <div className="mb-6 flex min-w-0 items-center gap-3">
      <Avatar
        src={context.logoUrl ?? undefined}
        alt={context.name}
        fallback={context.name.charAt(0).toUpperCase() || '?'}
        shape="square"
        size="md"
        cropCoords={toCropCoords(context.logoCrop)}
      />
      <Title size="sm" className="min-w-0 truncate border-none mb-0 pb-0">
        {label}
      </Title>
    </div>
  );
}
