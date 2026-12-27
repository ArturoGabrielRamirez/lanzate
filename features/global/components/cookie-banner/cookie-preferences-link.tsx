'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import type { CookiePreferencesLinkProps } from '@/features/global/components/cookie-banner/cookie-banner.types';
import { openCookiePreferences } from '@/features/global/utils/cookie-consent';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Footer link that opens the cookie banner again, so the visitor can change what they chose.
 * It looks like the other legal links next to it; it is a button because it does not navigate.
 */
export function CookiePreferencesLink({ className }: CookiePreferencesLinkProps) {
    const t = useTranslations('cookie');

    return (
        <Button
            type="button"
            variant="ghost"
            onClick={openCookiePreferences}
            className={cn('h-auto p-0 font-normal hover:bg-transparent', className)}
        >
            {t('preferencesLink')}
        </Button>
    );
}
