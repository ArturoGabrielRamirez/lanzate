/**
 * Storefront Footer Component
 *
 * Public footer for the storefront. Shows contact details and opening hours
 * from the store's main branch, and a link to its published sales terms —
 * all real, already-available data (reused from the same actions the hero
 * and checkout use). Each block only renders when the underlying data
 * actually exists; nothing is shown as a placeholder.
 *
 * Only rendered when theme.showFooter is true (controlled by StorefrontLayout parent).
 */

import { StoreLegalDocType } from '@prisma/client';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Container } from '@/features/global/components/container';
import { Text } from '@/features/global/components/typography/text/text';
import { LegalContentDialog } from '@/features/storefront/components/legal-content-dialog';
import { STOREFRONT_WITHDRAWAL_ROUTE } from '@/features/storefront/constants';
import type { StorefrontFooterProps } from '@/features/storefront/types/storefront.types';
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action';
import { getStoreLegalContentAction } from '@/features/stores/actions/get-store-legal-content.action';
import { getTodaySchedule, isOpenNow, parseOpeningHours } from '@/features/stores/utils/opening-hours.utils';
import { Link } from '@/i18n/navigation';

const MUTED_TEXT = 'color-mix(in srgb, var(--sf-text) 70%, transparent)';

export async function StorefrontFooter({ store }: StorefrontFooterProps) {
    const t = await getTranslations('storefront.footer');
    const currentYear = new Date().getFullYear();

    const [branchesResult, legalResult] = await Promise.all([
        getStoreBranchesAction(store.id),
        getStoreLegalContentAction(store.id, StoreLegalDocType.SALES_TERMS),
    ]);

    const branches = branchesResult.payload ?? [];
    const mainBranch = branches.find((b) => b.isMain) ?? branches[0] ?? null;
    const openingHours = mainBranch ? parseOpeningHours(mainBranch.openingHours) : null;
    const todaySchedule = getTodaySchedule(openingHours);
    const legalContent = legalResult.payload;

    const hasContactInfo = !!mainBranch && !!(mainBranch.phone || mainBranch.email || mainBranch.address);
    const hasHoursInfo = !!openingHours && (openingHours.isOpen24Hours || !!todaySchedule);
    const hasTopRow = hasContactInfo || hasHoursInfo;

    return (
        <footer
            className="mt-auto border-t"
            style={{
                backgroundColor: 'color-mix(in srgb, var(--sf-text) 3%, var(--sf-bg))',
                borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)',
            }}
        >
            <Container innerClassName="py-10">
                {hasTopRow && (
                    <div className="grid gap-8 pb-8 sm:grid-cols-2">
                        {hasContactInfo && mainBranch && (
                            <div className="flex flex-col gap-2">
                                <Text size="sm" className="font-semibold" style={{ color: 'var(--sf-text)' }}>
                                    {t('contactHeading')}
                                </Text>
                                {mainBranch.phone && (
                                    <div className="flex items-center gap-2 text-sm" style={{ color: MUTED_TEXT }}>
                                        <Phone className="h-4 w-4 shrink-0" />
                                        <span>{mainBranch.phone}</span>
                                    </div>
                                )}
                                {mainBranch.email && (
                                    <div className="flex items-center gap-2 text-sm" style={{ color: MUTED_TEXT }}>
                                        <Mail className="h-4 w-4 shrink-0" />
                                        <span>{mainBranch.email}</span>
                                    </div>
                                )}
                                {mainBranch.address && (
                                    <div className="flex items-center gap-2 text-sm" style={{ color: MUTED_TEXT }}>
                                        <MapPin className="h-4 w-4 shrink-0" />
                                        <span>{mainBranch.address}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {hasHoursInfo && openingHours && (
                            <div className="flex flex-col gap-2">
                                <Text size="sm" className="font-semibold" style={{ color: 'var(--sf-text)' }}>
                                    {t('hoursHeading')}
                                </Text>
                                <div className="flex items-center gap-2 text-sm" style={{ color: MUTED_TEXT }}>
                                    <Clock className="h-4 w-4 shrink-0" />
                                    {openingHours.isOpen24Hours ? (
                                        <span>{t('open24h')}</span>
                                    ) : (
                                        todaySchedule && (
                                            <span>
                                                {isOpenNow(todaySchedule) ? t('openNow') : t('closedNow')}
                                                {' · '}
                                                {t('todayHours', {
                                                    open: todaySchedule.openTime,
                                                    close: todaySchedule.closeTime,
                                                })}
                                            </span>
                                        )
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div
                    className={`flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between ${hasTopRow ? 'border-t pt-6' : ''}`}
                    style={hasTopRow ? { borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' } : undefined}
                >
                    <Text size="sm" style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}>
                        © {currentYear}{' '}
                        <span className="font-medium" style={{ color: 'var(--sf-text)' }}>
                            {store.name}
                        </span>
                        {t('rights')}
                    </Text>

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                        <Link
                            href={`/s/${store.subdomain}${STOREFRONT_WITHDRAWAL_ROUTE}`}
                            className="text-sm underline-offset-4 hover:underline"
                            style={{ color: 'var(--sf-text)' }}
                        >
                            {t('withdrawalLink')}
                        </Link>
                        {legalContent?.content && (
                            <LegalContentDialog triggerLabel={t('salesTermsLink')} content={legalContent.content} />
                        )}
                    </div>
                </div>
            </Container>
        </footer>
    );
}
