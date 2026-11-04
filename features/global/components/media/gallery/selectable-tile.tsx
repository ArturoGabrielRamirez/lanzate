'use client';

import { Check, Trash2 } from 'lucide-react';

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
        <button
          type="button"
          onClick={() => onDelete(url)}
          disabled={deleting}
          className="absolute top-1 left-1 flex h-7 w-7 items-center justify-center rounded-full bg-destructive/80 text-white transition-opacity disabled:pointer-events-none md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          aria-label="Delete"
        >
          {deleting ? (
            <Spinner size="xs" />
          ) : (
            <Trash2 className="h-3 w-3" />
          )}
        </button>
      )}
    </div>
  );
}
