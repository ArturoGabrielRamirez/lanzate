/**
 * CookiePanel Props
 *
 * Props for the cookie consent banner component shown to first-time visitors
 * on public pages.
 */
export interface CookiePanelProps {
    title?: string;
    message?: string;
    acceptText?: string;
    customizeText?: string;
    icon?: 'cookie' | 'shield' | 'info';
    className?: string;
    privacyHref?: string;
    termsHref?: string;
}

/**
 * Cookie preference toggles.
 * `necessary` is always true and cannot be disabled.
 */
export interface CookiePrefs {
    necessary: boolean;
    functional: boolean;
    analytics: boolean;
    marketing: boolean;
}
