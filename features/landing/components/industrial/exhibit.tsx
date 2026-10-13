import Image, { type StaticImageData } from 'next/image';

import { cn } from '@/features/shadcn/utils/cn';

interface ExhibitProps {
  src: StaticImageData;
  alt: string;
  caption?: string;
  className?: string;
  imgClassName?: string;
}

/**
 * Frames a reused illustration as a spec-sheet figure: desaturated to sit
 * inside the technical palette, with a mono caption bar like a drawing's
 * exhibit label.
 */
export function Exhibit({ src, alt, caption, className, imgClassName }: ExhibitProps) {
  return (
    <div className={cn('flex flex-col border border-border bg-card', className)}>
      {caption && (
        <div className="border-b border-border px-3 py-1.5 font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
          {caption}
        </div>
      )}
      <div className="flex flex-1 items-center justify-center p-4">
        <Image
          src={src}
          alt={alt}
          className={cn('grayscale contrast-125 opacity-90', imgClassName)}
        />
      </div>
    </div>
  );
}
