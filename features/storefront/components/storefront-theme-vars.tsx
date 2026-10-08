'use client';

/**
 * StorefrontThemeVars
 *
 * Mirrors the store's --sf-* theme variables onto the document root.
 *
 * StorefrontLayout sets --sf-* as inline styles on its wrapper div, which
 * covers everything rendered in normal document flow. But Radix portals
 * (Sheet/Dialog/DropdownMenu, used by the cart drawer and the checkout
 * confirmation dialog) mount outside that wrapper — directly under
 * <body> — so they never see those custom properties and any
 * var(--sf-primary) usage inside them resolves to nothing.
 *
 * Setting the same variables on document.documentElement makes them
 * available to portaled content too, since :root is an ancestor of
 * both the wrapper div and <body>.
 */

import { useEffect } from 'react';

interface StorefrontThemeVarsProps {
    primaryColor: string;
    backgroundColor: string;
    textColor: string;
    radius: string;
    fontFamily: string;
}

const VAR_NAMES = ['--sf-primary', '--sf-bg', '--sf-text', '--sf-radius', '--sf-font'] as const;

export function StorefrontThemeVars({
    primaryColor,
    backgroundColor,
    textColor,
    radius,
    fontFamily,
}: StorefrontThemeVarsProps) {
    useEffect(() => {
        const root = document.documentElement;
        const values = [primaryColor, backgroundColor, textColor, radius, fontFamily];
        VAR_NAMES.forEach((name, i) => root.style.setProperty(name, values[i]));

        return () => {
            VAR_NAMES.forEach((name) => root.style.removeProperty(name));
        };
    }, [primaryColor, backgroundColor, textColor, radius, fontFamily]);

    return null;
}
