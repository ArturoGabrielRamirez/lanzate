import { Scale } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { StoreLoginContextBanner } from '@/features/auth/components/store-login-context-banner';
import { getStoreLoginContextService } from '@/features/auth/services/get-store-login-context.service';
import { requireAuth } from '@/features/auth/utils';
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { AcceptTermsButton } from '@/features/legal/components/accept-terms-button';
import { MarkdownRenderer } from '@/features/legal/components/markdown-renderer';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';

export default async function AcceptTermsPage({
    searchParams,
}: {
    searchParams: Promise<{ redirect?: string }>;
}) {
    const [termsContent, { dbUser }, t, { redirect: redirectParam }] = await Promise.all([
        getLegalContentService('TERMS'),
        requireAuth(),
        getTranslations('legal.acceptTerms'),
        searchParams,
    ]);

    // Never trust a raw query param as a navigation target — same rule used
    // everywhere else this app threads a post-auth `redirect` through
    // (resolveAuthRedirect: a path of this site, or a page of the app's
    // domain or one of its stores).
    const redirectTo = safeAuthRedirectValue(redirectParam);

    const storeContext = await getStoreLoginContextService(redirectTo);
    const tStore = await getTranslations('auth.storeContext');

    const isFirstTime = dbUser.termsAcceptedVersion === 0;
    // Terms up to date but no birth date saved yet: only the 18+ check is missing, not new terms
    const isAgeCheckOnly =
        !isFirstTime && !dbUser.birthDate && !(termsContent?.version && dbUser.termsAcceptedVersion < termsContent.version);

    return (
        <div className="flex w-full max-w-3xl flex-1 flex-col self-center md:flex-none">
            <IndustrialCard
                tone="raised"
                grainy
                className="flex-1 md:flex-none"
                tag={`LANZATE — ${t('page.sectionHeading')}`}
                rev={termsContent?.version ? t('page.versionLabel', { version: termsContent.version }) : undefined}
                footer={
                    <div className="flex flex-col gap-3 p-4">
                        <Text size="eyebrow">{t('page.acceptanceStep')}</Text>
                        <Text size="caption">{t('page.consentNotice', { button: t('acceptButton') })}</Text>
                        <AcceptTermsButton redirectTo={redirectTo} hasBirthDate={Boolean(dbUser.birthDate)} />
                    </div>
                }
            >
                {/* Header: what this screen is and why the person is here */}
                {storeContext && (
                    <div className="px-4 pt-4">
                        <StoreLoginContextBanner context={storeContext} label={tStore('signingInFor', { store: storeContext.name })} />
                    </div>
                )}
                <Item
                    variant="ghost"
                    rounded="none"
                    iconRounded="none"
                    size="lg"
                    iconVariant="primary"
                    icon={<Scale />}
                    label={isFirstTime ? t('page.titleFirstTime') : isAgeCheckOnly ? t('page.titleAgeCheck') : t('page.titleUpdated')}
                    description={isFirstTime ? t('page.subtitleFirstTime') : isAgeCheckOnly ? t('page.subtitleAgeCheck') : t('page.subtitleUpdated')}
                    descriptionClassName="whitespace-normal overflow-visible"
                />

                {/* The document: an inset sheet, so it reads as the thing being signed */}
                <div className="flex min-h-0 flex-1 flex-col gap-2 border-t border-border p-4 md:flex-none">
                    <Text size="eyebrow">{t('page.documentStep')}</Text>
                    <BaseSurface
                        variant="muted"
                        rounded="none"
                        className="min-h-0 flex-1 overflow-y-auto md:max-h-[50vh] md:flex-none"
                    >
                        {termsContent?.content ? (
                            <MarkdownRenderer content={termsContent.content} />
                        ) : (
                            <>
                                <Text>{t('page.fallbackIntro')}</Text>
                                <Text>{t('page.fallbackAgeRequirement')}</Text>
                                <Text>
                                    {t.rich('page.fallbackFullText', {
                                        link: (chunks) => (
                                            <Button variant="link" size="xs" className="h-auto p-0" asChild>
                                                <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer">
                                                    {chunks}
                                                </a>
                                            </Button>
                                        ),
                                    })}
                                </Text>
                            </>
                        )}
                    </BaseSurface>
                </div>
            </IndustrialCard>
        </div>
    );
}
