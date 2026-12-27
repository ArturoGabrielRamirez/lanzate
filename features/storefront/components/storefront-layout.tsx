/**
 * Storefront Layout Component
 *
 * Root layout for every public storefront page.
 * Injects theme CSS custom properties at the wrapper level so all
 * child components can consume `var(--sf-*)` without prop drilling.
 *
 * The CSS variable approach makes this fully forward-compatible:
 * when per-store themes are persisted in the database, only the
 * data layer changes — this component stays the same.
 */

import { StorefrontThemeVars } from '@/features/storefront/components/storefront-theme-vars';
import {
    THEME_BORDER_RADIUS_MAP,
    THEME_FONT_FAMILY_MAP,
} from '@/features/storefront/constants/theme-css-maps.constants';
import '@/features/storefront/styles/storefront.css';
import type { StorefrontLayoutProps } from '@/features/storefront/types/storefront.types';

export function StorefrontLayout({
    /* store, */
    theme,
    children,
}: StorefrontLayoutProps) {
    const radius = THEME_BORDER_RADIUS_MAP[theme.borderRadius];
    const fontFamily = THEME_FONT_FAMILY_MAP[theme.fontFamily];

    return (
        <div
            className="storefront-shell"
            style={
                {
                    '--sf-primary': theme.primaryColor,
                    '--sf-bg': theme.backgroundColor,
                    '--sf-text': theme.textColor,
                    '--sf-radius': radius,
                    '--sf-font': fontFamily,
                    fontFamily: 'var(--sf-font)',
                    color: 'var(--sf-text)',
                    backgroundColor: 'var(--sf-bg)',
                    minHeight: '100dvh',
                    display: 'flex',
                    flexDirection: 'column',
                } as React.CSSProperties
            }
        >
            {/* Mirrors these vars onto <html> so Radix portals (Sheet/Dialog,
                mounted outside this div) can also resolve var(--sf-*). */}
            <StorefrontThemeVars
                primaryColor={theme.primaryColor}
                backgroundColor={theme.backgroundColor}
                textColor={theme.textColor}
                radius={radius}
                fontFamily={fontFamily}
            />
            {children}
        </div>
    );
}
