'use client';

import { Check, ChevronDown, ChevronUp, Cookie, Info, Shield, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import type { CookiePanelProps, CookiePrefs } from '@/features/global/components/cookie-banner/cookie-banner.types';
import { cn } from '@/features/shadcn/utils/cn';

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
}: {
    title: string;
    desc: string;
    field: keyof CookiePrefs;
    locked?: boolean;
    prefs: CookiePrefs;
    onToggle: (field: keyof CookiePrefs) => void;
    requiredLabel: string;
}) {
    return (
        <div className="flex items-start gap-2 p-2 rounded-lg border border-border">
            <button
                type="button"
                disabled={locked}
                onClick={() => !locked && onToggle(field)}
                className={cn(
                    'mt-0.5 inline-flex size-5 items-center justify-center rounded border',
                    locked
                        ? 'bg-muted text-muted-foreground border-border cursor-not-allowed'
                        : 'bg-background border-border hover:bg-accent cursor-pointer',
                )}
                aria-pressed={prefs[field]}
                aria-label={`${title} cookie preference`}
            >
                {prefs[field] && <Check className="size-4" />}
            </button>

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
 * Shown on first visit (no `cookie-consent` key in localStorage).
 * Allows visitors to accept all cookies or customise their preferences.
 * On acceptance or close the banner animates out and is unmounted.
 *
 * Preferences are persisted in localStorage:
 * - `cookie-consent` — "true" | "false"
 * - `cookie-preferences` — JSON stringified CookiePrefs object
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
        const stored =
            typeof window !== 'undefined' ? localStorage.getItem('cookie-consent') : null;

        if (!stored) {
            setRender(true);
            requestAnimationFrame(() => setVisible(true));
        }

        const storedPrefs = localStorage.getItem('cookie-preferences');
        if (storedPrefs) {
            try {
                const parsed = JSON.parse(storedPrefs) as CookiePrefs;
                setPrefs({ ...parsed, necessary: true });
            } catch {
                // Malformed stored preferences — keep defaults
            }
        }
    }, []);

    useEffect(() => {
        if (showPrefs && prefsRef.current) {
            const h = prefsRef.current.scrollHeight;
            setPrefsHeight(h);
        } else {
            setPrefsHeight(0);
        }
    }, [showPrefs, prefs]);

    function closeWithExit(val?: 'true' | 'false') {
        if (val) localStorage.setItem('cookie-consent', val);
        setVisible(false);
        setTimeout(() => setRender(false), 300);
    }

    function savePreferences() {
        localStorage.setItem('cookie-preferences', JSON.stringify(prefs));
        localStorage.setItem('cookie-consent', 'true');
        setShowPrefs(false);
        setVisible(false);
        setTimeout(() => setRender(false), 300);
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
            aria-label="Cookie consent"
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

                    <button
                        type="button"
                        onClick={() => closeWithExit()}
                        className="ml-auto inline-flex size-8 items-center justify-center rounded-md hover:bg-foreground/5 cursor-pointer"
                        aria-label={t('close')}
                    >
                        <X className="size-4 text-muted-foreground" />
                    </button>
                </div>

                {/* Description with privacy and terms links */}
                <p className="text-xs leading-5 text-muted-foreground">
                    {message || t('message')} {t('seeOur')}{' '}
                    <a
                        href={privacyHref}
                        className="underline underline-offset-4 hover:text-foreground cursor-pointer"
                    >
                        {t('privacyPolicy')}
                    </a>{' '}
                    {t('and')}{' '}
                    <a
                        href={termsHref}
                        className="underline underline-offset-4 hover:text-foreground cursor-pointer"
                    >
                        {t('termsAndConditions')}
                    </a>
                    .
                </p>

                {/* Primary action buttons */}
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowPrefs((p) => !p)}
                        className={cn(
                            'px-3 py-1.5 rounded-md border border-border/70 cursor-pointer',
                            'bg-muted text-muted-foreground text-xs',
                            'hover:bg-muted/80 transition-colors flex items-center gap-1',
                        )}
                        aria-expanded={showPrefs}
                        aria-controls="cookie-preferences-inline"
                    >
                        {customizeText || t('customizeText')}
                        {showPrefs ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
                    </button>

                    <button
                        type="button"
                        onClick={() => closeWithExit('true')}
                        className={cn(
                            'px-3 py-1.5 rounded-md text-xs cursor-pointer',
                            'bg-primary text-primary-foreground',
                            'hover:bg-primary/90 transition-colors',
                        )}
                    >
                        {acceptText || t('acceptText')}
                    </button>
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
                                prefs={prefs}
                                onToggle={togglePref}
                                requiredLabel={t('preferences.necessary.required')}
                            />
                            <PrefRow
                                title={t('preferences.marketing.title')}
                                desc={t('preferences.marketing.description')}
                                field="marketing"
                                prefs={prefs}
                                onToggle={togglePref}
                                requiredLabel={t('preferences.necessary.required')}
                            />

                            <div className="flex justify-end gap-2 mt-1">
                                <button
                                    type="button"
                                    onClick={() => setShowPrefs(false)}
                                    className="px-2.5 py-1 rounded-md border border-border bg-muted text-muted-foreground text-xs hover:bg-muted/80 cursor-pointer"
                                >
                                    {t('cancel')}
                                </button>
                                <button
                                    type="button"
                                    onClick={savePreferences}
                                    className="px-2.5 py-1 rounded-md bg-primary text-primary-foreground text-xs hover:bg-primary/90 cursor-pointer"
                                >
                                    {t('savePreferences')}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export { CookiePanel };
