'use client';

import { Check, Trash2 } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { Spinner } from '@/features/global/components/spinner/spinner';
import type { SelectableTileProps } from '@/features/profile/types/media-selector.types';
import { cn } from '@/features/shadcn/utils/cn';

export function SelectableTile({
  url,
  imageSrc,
  alt,
  isSelected,
  isAvatar = false,
  onSelect,
  onDelete,
  deleting,
}: SelectableTileProps) {
  return (
    <div className="relative group">
      {/* Exception: an image tile that selects itself, not a labelled button */}
      <button
        type="button"
        onClick={() => onSelect(url)}
        className={cn(
          'relative block w-full overflow-hidden rounded-lg border-2 transition-all',
          isAvatar ? 'aspect-square' : 'aspect-video',
          isSelected
            ? 'border-primary ring-2 ring-primary ring-offset-2 ring-offset-background'
            : 'border-transparent hover:border-muted-foreground/40',
        )}
        aria-pressed={isSelected}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc ?? url}
          alt={alt}
          className="w-full h-full object-cover bg-muted"
          loading="lazy"
        />

        {isSelected && (
          <span className="pointer-events-none absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
            <Check className="h-3 w-3" />
          </span>
        )}
      </button>

      {onDelete && (
        <Button
          type="button"
          variant="destructive"
          size="icon-xs"
          rounded
          onClick={() => onDelete(url)}
          disabled={deleting}
          // Laid over the image, so opaque; on desktop it only shows while hovering the tile
          className="absolute top-1 left-1 bg-background! md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          aria-label="Delete"
        >
          {deleting ? <Spinner size="xs" /> : <Trash2 />}
        </Button>
      )}
    </div>
  );
}
