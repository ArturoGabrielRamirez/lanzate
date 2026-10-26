'use client';

import Image from 'next/image';

import { Dialog, DialogContent, DialogTitle } from '@/features/global/components/dialog/dialog';
import type { ImageLightboxProps } from '@/features/global/types/image-lightbox.types';

/**
 * Full-size image viewer on top of the global Dialog, so it closes with Escape or a click
 * outside, traps focus and locks the page scroll. Shows the image uncropped for inspection.
 */
function ImageLightbox({ open, onOpenChange, src, alt, title }: ImageLightboxProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                size="full"
                aria-describedby={undefined}
                className="w-auto max-w-[90vw] gap-0 border-0 bg-transparent p-0 shadow-none sm:max-w-[90vw] [&_[data-slot=dialog-close]]:right-2 [&_[data-slot=dialog-close]]:top-2 [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:bg-black/50 [&_[data-slot=dialog-close]]:p-2 [&_[data-slot=dialog-close]]:text-white [&_[data-slot=dialog-close]]:opacity-100 [&_[data-slot=dialog-close]]:backdrop-blur-sm [&_[data-slot=dialog-close]:hover]:bg-black/70"
            >
                <DialogTitle className="sr-only">{title}</DialogTitle>
                <Image
                    src={src}
                    alt={alt}
                    width={1200}
                    height={1200}
                    className="max-h-[90vh] max-w-[90vw] object-contain"
                    priority
                />
            </DialogContent>
        </Dialog>
    );
}

export { ImageLightbox };
