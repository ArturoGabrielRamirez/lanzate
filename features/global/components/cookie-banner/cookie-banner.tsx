'use client';

import { ChevronDown, ChevronUp, Cookie, Info, Shield, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import type { CookiePanelProps, CookiePrefs, PrefRowProps } from '@/features/global/components/cookie-banner/cookie-banner.types';
import { Text } from '@/features/global/components/typography/text/text';
import {
    ACCEPT_ALL_PREFS,
    NECESSARY_ONLY_PREFS,
    OPEN_COOKIE_PREFERENCES_EVENT,
    hasCookieConsent,
    readCookiePreferences,
    saveCookieChoice,
} from '@/features/global/utils/cookie-consent';
import { Checkbox } from '@/features/shadcn/components/ui/checkbox';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

/**
 * PrefRow — single preference toggle row inside the expandable preferences panel.
 *
 * Extracted to file scope (not nested inside CookiePanel) so it is a stable
 * named function declaration rather than an inline closure re-created on every
 * render. Follows project convention: functions, not classes or inner closures.
 */
function PrefRow({
    title,
    desc,
    field,
    locked,
    prefs,
    onToggle,
    requiredLabel,
}: PrefRowProps) {
    const t = useTranslations('cookie');

    return (
        <div className="flex items-start gap-2 p-2 rounded-lg border border-border">
            <Checkbox
                className="mt-0.5 size-5"
                checked={prefs[field]}
                disabled={locked}
                onCheckedChange={() => onToggle(field)}
                aria-label={t('preferenceAria', { title })}
            />

            <div className="flex-1">
                <div className="text-xs font-medium">
                    {title}{' '}
                    {locked && (
                        <span className="text-[10px] text-muted-foreground">{requiredLabel}</span>
                    )}
                </div>
                <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>
            </div>
        </div>
    );
}

/**
 * CookiePanel — cookie consent banner for public pages.
 *
 * Shown on first visit (no saved choice in localStorage) and again when the visitor asks for it
 * from the "Cookie preferences" link in the footers.
 *
 * Every way of closing it saves a choice, so it does not come back on the next visit:
 * - "Accept all" saves everything the app uses (necessary + functional).
 * - Closing with the X saves necessary only.
 * - "Save preferences" saves what the visitor ticked.
 * Analytics and marketing are listed but locked off: the app does not use them yet.
 * Reading and writing the choice lives in `features/global/utils/cookie-consent.ts`.
 */
function CookiePanel({
    title,
    message,
    acceptText,
    customizeText,
    icon = 'cookie',
    className,
    privacyHref = '/privacy-policy',
    termsHref = '/terms-and-conditions',
}: CookiePanelProps) {
    const t = useTranslations('cookie');

    const [visible, setVisible] = useState(false);
    const [render, setRender] = useState(false);
    const [showPrefs, setShowPrefs] = useState(false);
    const [prefs, setPrefs] = useState<CookiePrefs>({
        necessary: true,
        functional: false,
        analytics: false,
        marketing: false,
    });

    const prefsRef = useRef<HTMLDivElement | null>(null);
    const [prefsHeight, setPrefsHeight] = useState<number>(0);

    useEffect(() => {
        if (!hasCookieConsent()) {
            setRender(true);
            requestAnimationFrame(() => setVisible(true));
        }

        const storedPrefs = readCookiePreferences();
        if (storedPrefs) setPrefs(storedPrefs);

        function reopen() {
            const current = readCookiePreferences();
            if (current) setPrefs(current);
            setRender(true);
            setShowPrefs(true);
            requestAnimationFrame(() => setVisible(true));
        }

        window.addEventListener(OPEN_COOKIE_PREFERENCES_EVENT, reopen);
        return () => window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, reopen);
    }, []);

    useEffect(() => {
        if (showPrefs && prefsRef.current) {
            const h = prefsRef.current.scrollHeight;
            setPrefsHeight(h);
        } else {
            setPrefsHeight(0);
        }
    }, [showPrefs, prefs]);

    function hideBanner() {
        setShowPrefs(false);
        setVisible(false);
        setTimeout(() => setRender(false), 300);
    }

    function acceptAll() {
        saveCookieChoice(ACCEPT_ALL_PREFS);
        setPrefs(ACCEPT_ALL_PREFS);
        hideBanner();
    }

    function closeWithoutChoosing() {
        saveCookieChoice(NECESSARY_ONLY_PREFS);
        setPrefs(NECESSARY_ONLY_PREFS);
        hideBanner();
    }

    function savePreferences() {
        // Analytics and marketing are not used by the app: whatever the state says, they are saved off.
        saveCookieChoice({ ...prefs, necessary: true, analytics: false, marketing: false });
        hideBanner();
    }

    function togglePref(field: keyof CookiePrefs) {
        setPrefs((p) => ({ ...p, [field]: !p[field] }));
    }

    if (!render) return null;

    const IconEl = icon === 'shield' ? Shield : icon === 'info' ? Info : Cookie;

    return (
        <div
            role="dialog"
            aria-live="polite"
            aria-label={t('dialogLabel')}
            className={cn('fixed right-4 bottom-4 md:right-6 md:bottom-6', 'z-50 w-[360px] max-w-[90vw]')}
        >
            <div
                className={cn(
                    'relative border border-border/70 rounded-xl bg-card/95 text-card-foreground shadow-xl backdrop-blur',
                    'p-4 flex flex-col gap-3',
                    visible
                        ? cn('animate-in', 'fade-in', 'slide-in-from-bottom-8')
                        : cn('animate-out', 'fade-out', 'slide-out-to-bottom-8'),
                    'duration-300 ease-out',
                    className,
                )}
            >
                {/* Header row: icon + title + close button */}
                <div className="flex items-center gap-3">
                    <span className="inline-flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
                        <IconEl className="size-5" aria-hidden="true" />
                    </span>

                    <h2 className="text-sm font-semibold leading-5">{title || t('title')}</h2>

                    <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={closeWithoutChoosing}
                        className="ml-auto text-muted-foreground!"
                        aria-label={t('close')}
                    >
                        <X className="size-4" />
                    </Button>
                </div>

                {/* Description with privacy and terms links */}
                <Text size="caption" className="leading-5">
                    {message || t('message')} {t('seeOur')}{' '}
                    <Link
                        href={privacyHref}
                        className="underline underline-offset-4 hover:text-foreground"
                    >
                        {t('privacyPolicy')}
                    </Link>{' '}
                    {t('and')}{' '}
                    <Link
                        href={termsHref}
                        className="underline underline-offset-4 hover:text-foreground"
                    >
                        {t('termsAndConditions')}
                    </Link>
                    .
                </Text>

                {/* Primary action buttons */}
                <div className="flex items-center gap-2">
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setShowPrefs((p) => !p)}
                        aria-expanded={showPrefs}
                        aria-controls="cookie-preferences-inline"
                    >
                        {customizeText || t('customizeText')}
                        {showPrefs ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                    </Button>

                    <Button size="sm" onClick={acceptAll}>
                        {acceptText || t('acceptText')}
                    </Button>
                </div>

                {/* Expandable preferences panel */}
                <div
                    id="cookie-preferences-inline"
                    ref={prefsRef}
                    style={{ height: prefsHeight ? `${prefsHeight}px` : 0 }}
                    className="overflow-hidden transition-[height] duration-300 ease-out will-change-[height]"
                >
                    {showPrefs && (
                        <div className="mt-2 flex flex-col gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                            <PrefRow
                                title={t('preferences.necessary.title')}
                                desc={t('preferences.necessary.description')}
                                field="necessary"
                                locked
                                prefs={prefs}
                                onToggle={togglePref}
                                requiredLabel={t('preferences.necessary.required')}
                            />
                            <PrefRow
                                title={t('preferences.functional.title')}
                                desc={t('preferences.functional.description')}
                                field="functional"
                                prefs={prefs}
                                onToggle={togglePref}
                                requiredLabel={t('preferences.necessary.required')}
                            />
                            <PrefRow
                                title={t('preferences.analytics.title')}
                                desc={t('preferences.analytics.description')}
                                field="analytics"
                                locked
                                prefs={prefs}
                                onToggle={togglePref}
                                requiredLabel={t('preferences.notUsed')}
                            />
                            <PrefRow
                                title={t('preferences.marketing.title')}
                                desc={t('preferences.marketing.description')}
                                field="marketing"
                                locked
                                prefs={prefs}
                                onToggle={togglePref}
                                requiredLabel={t('preferences.notUsed')}
                            />

                            <div className="flex justify-end gap-2 mt-1">
                                <Button variant="secondary" size="xs" onClick={() => setShowPrefs(false)}>
                                    {t('cancel')}
                                </Button>
                                <Button size="xs" onClick={savePreferences}>
                                    {t('savePreferences')}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export { CookiePanel };
