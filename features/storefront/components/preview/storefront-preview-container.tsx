'use client';

import { useEffect, useRef, useState } from 'react';

import { STOREFRONT_BASE_DOMAIN } from '@/features/global/constants/app.constants';
import {
    PREVIEW_DESKTOP_WIDTH,
    PREVIEW_INNER_HEIGHT,
    PREVIEW_MOBILE_WIDTH,
} from '@/features/storefront/constants/storefront.constants';
import type {
    StorefrontPreviewContainerProps,
    ViewportMode,
} from '@/features/storefront/types/storefront.types';

export type { ViewportMode };

export function StorefrontPreviewContainer({
    children,
    subdomain,
    mode,
}: StorefrontPreviewContainerProps) {
    const outerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(0.5);

    const innerWidth = mode === 'desktop' ? PREVIEW_DESKTOP_WIDTH : PREVIEW_MOBILE_WIDTH;

    useEffect(() => {
        const el = outerRef.current;
        if (!el) return;

        const update = () => setScale(el.clientWidth / innerWidth);
        update();

        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, [innerWidth]);

    return (
        <div className="sticky top-4">
            <div className="overflow-hidden rounded-xl border shadow-sm">
                {/* Browser bar */}
                <div className="flex items-center gap-2 border-b bg-muted/50 px-3 py-2">
                    <div className="flex shrink-0 items-center gap-1.5">
                        <div className="size-2.5 rounded-full bg-red-400" />
                        <div className="size-2.5 rounded-full bg-yellow-400" />
                        <div className="size-2.5 rounded-full bg-green-400" />
                    </div>
                    <div className="min-w-0 flex-1 truncate rounded-md bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
                        {subdomain}.{STOREFRONT_BASE_DOMAIN}
                    </div>
                </div>

                {/* Scale viewport */}
                <div
                    ref={outerRef}
                    className="overflow-hidden"
                    style={{ height: `${PREVIEW_INNER_HEIGHT * scale}px` }}
                >
                    <div
                        style={{
                            width: `${innerWidth}px`,
                            height: `${PREVIEW_INNER_HEIGHT}px`,
                            transform: `scale(${scale})`,
                            transformOrigin: 'top left',
                        }}
                    >
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
