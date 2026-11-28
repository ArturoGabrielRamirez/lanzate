import { FileText, Scale } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { StoreLoginContextBanner } from '@/features/auth/components/store-login-context-banner';
import { getStoreLoginContextService } from '@/features/auth/services/get-store-login-context.service';
import { requireAuth } from '@/features/auth/utils';
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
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
        <div className="w-full max-w-3xl mx-auto">
            <BaseSurface
                grainy
                className="flex flex-col gap-6 p-8 bg-card/10 backdrop-blur-2xl relative dark:shadow-2xl shadow-xl"
            >
                {storeContext && (
                    <StoreLoginContextBanner context={storeContext} label={tStore('signingInFor', { store: storeContext.name })} />
                )}

                {/* Header */}
                <div className="flex items-start gap-4">
                    <div className="flex items-center justify-center h-12 w-12 rounded-full bg-primary/10 shrink-0 mt-0.5">
                        <Scale className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <Title className="border-none mb-0 pb-0">
                            {isFirstTime ? t('page.titleFirstTime') : isAgeCheckOnly ? t('page.titleAgeCheck') : t('page.titleUpdated')}
                        </Title>
                        <Typography variant="muted" className="text-sm">
                            {isFirstTime ? t('page.subtitleFirstTime') : isAgeCheckOnly ? t('page.subtitleAgeCheck') : t('page.subtitleUpdated')}
                        </Typography>
                        {termsContent?.version && (
                            <Text size="xs" className="mt-1">
                                {t('page.versionLabel', { version: termsContent.version })}
                            </Text>
                        )}
                    </div>
                </div>

                {/* Terms content */}
                <div className="border border-border/60 rounded-lg bg-background/60 p-6 max-h-[60vh] overflow-y-auto">
                    <div className="flex items-center gap-2 text-primary mb-4">
                        <FileText className="h-5 w-5" />
                        <h2 className="text-lg font-bold">{t('page.sectionHeading')}</h2>
                    </div>

                    {termsContent?.content ? (
                        <MarkdownRenderer content={termsContent.content} />
                    ) : (
                        <div className="text-sm leading-relaxed text-foreground space-y-4">
                            <Text size="inherit" tone="inherit">{t('page.fallbackIntro')}</Text>
                            <Text size="inherit" tone="inherit">{t('page.fallbackAgeRequirement')}</Text>
                            <Text size="inherit" tone="inherit">
                                {t.rich('page.fallbackFullText', {
                                    link: (chunks) => (
                                        <a
                                            href="/terms-and-conditions"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-primary underline underline-offset-4 hover:text-primary/80"
                                        >
                                            {chunks}
                                        </a>
                                    ),
                                })}
                            </Text>
                        </div>
                    )}
                </div>

                {/* Action area */}
                <div className="flex flex-col gap-3">
                    <Typography variant="muted" className="text-xs">
                        {t('page.consentNotice', { button: t('acceptButton') })}
                    </Typography>
                    <AcceptTermsButton redirectTo={redirectTo} hasBirthDate={Boolean(dbUser.birthDate)} />
                </div>
            </BaseSurface>
        </div>
    );
}
