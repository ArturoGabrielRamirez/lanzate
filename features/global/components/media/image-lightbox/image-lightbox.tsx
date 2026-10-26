'use client';

import { X } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/features/global/components/dialog/dialog';
import type { ImageLightboxProps } from '@/features/global/types/image-lightbox.types';

/**
 * Full-size image viewer on top of the global Dialog, so it closes with Escape or a click
 * outside, traps focus and locks the page scroll. Shows the image uncropped for inspection.
 */
function ImageLightbox({ open, onOpenChange, src, alt, title }: ImageLightboxProps) {
    const t = useTranslations('global.dialog');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                size="full"
                showClose={false}
                aria-describedby={undefined}
                className="w-auto max-w-[90vw] gap-0 border-0 bg-transparent p-0 shadow-none sm:max-w-[90vw]"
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
                <DialogClose className="absolute right-2 top-2 z-10 flex size-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <X className="size-4" />
                    <span className="sr-only">{t('close')}</span>
                </DialogClose>
            </DialogContent>
        </Dialog>
    );
}

export { ImageLightbox };
