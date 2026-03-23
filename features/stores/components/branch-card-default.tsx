"use client";

import { ArrowRightLeft, Edit, Mail, MapPin, MoreHorizontal, Phone, Star, Store, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import {
    BaseCard,
    BaseCardContent,
    BaseCardFooter,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Title } from "@/features/global/components/typography/title/title";
import {
    DropDrawer,
    DropDrawerContent,
    DropDrawerGroup,
    DropDrawerItem,
    DropDrawerSeparator,
    DropDrawerTrigger,
} from "@/features/shadcn/components/ui/dropdrawer";
import { cn } from "@/features/shadcn/utils/cn";
import { BranchTransferDialog } from "@/features/stores/components/branch-transfer-dialog";
import type { BranchCardRowProps } from "@/features/stores/types";
import type { Branch, OpeningHours } from "@/features/stores/types/branch";

/**
 * BranchCardDefault Component
 *
 * Card-style branch card using the default (column) BaseCard layout.
 * Displays branch info stacked vertically — used in "grid" / card view mode.
 *
 * Footer actions:
 * - Mobile: three-dots button → DropDrawer with all 3 actions
 * - md: icon-only buttons
 * - lg+: icon + text buttons
 */
export function BranchCardDefault({ branch, storeId }: BranchCardRowProps) {
    const t = useTranslations('store.branches');
    const tNav = useTranslations('nav');
    const [transferOpen, setTransferOpen] = useState(false);

    const getHoursSummary = (raw: Branch["openingHours"]): string => {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) return t('hours.noSchedule');

        try {
            const hours = raw as unknown as OpeningHours;
            const days = [
                hours.monday,
                hours.tuesday,
                hours.wednesday,
                hours.thursday,
                hours.friday,
                hours.saturday,
                hours.sunday,
            ];
            const openDays = days.filter((d) => d?.isOpen).length;
            if (openDays === 0) return t('hours.closed');
            if (openDays === 7) return t('hours.allDays');

            const firstOpen = days.find((d) => d?.isOpen);
            if (firstOpen?.openTime && firstOpen?.closeTime) {
                return t('hours.daysRange', { count: openDays, openTime: firstOpen.openTime, closeTime: firstOpen.closeTime });
            }
            return t('hours.daysOpen', { count: openDays });
        } catch {
            return t('hours.noSchedule');
        }
    };

    return (
        <>
            <BaseCard
                variant="default"
                padding="none"
                rounded="md"
                hover="muted"
                layout="column"
                divided
            >
                <BaseCardHeader className="flex gap-2 items-center">
                    <span className={cn(
                        "rounded-full p-1.5 md:p-2",
                        branch.isMain && "bg-amber-500/30",
                        !branch.isMain && "bg-primary/30"
                    )}>
                        {branch.isMain
                            ? <Star className="size-4 md:size-5 fill-amber-500 text-amber-500" />
                            : <Store className="size-4 md:size-5 fill-primary text-primary" />
                        }
                    </span>
                    <Title size="sm">
                        {branch.name}
                    </Title>
                    {branch.isMain && (
                        <Badge
                            variant="outline"
                            showDot
                            className="font-bold uppercase tracking-widest text-amber-400 border-amber-300 bg-amber-50 dark:bg-amber-900/20"
                        >
                            {t('mainBadge')}
                        </Badge>
                    )}
                </BaseCardHeader>

                <BaseCardContent className="flex flex-col gap-2">

                    {branch.address ? (
                        <div className="flex items-start gap-1.5 min-w-0">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                            <p className="text-xs text-muted-foreground leading-snug">
                                {branch.address}
                            </p>
                        </div>
                    ) : (
                        <p className="text-xs text-muted-foreground/50 italic">{t('noAddress')}</p>
                    )}

                    <div className="flex flex-col gap-1">
                        {branch.phone ? (
                            <div className="flex items-center gap-1.5">
                                <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground truncate">{branch.phone}</span>
                            </div>
                        ) : null}
                        {branch.email ? (
                            <div className="flex items-center gap-1.5">
                                <Mail className="h-3 w-3 shrink-0 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground truncate">{branch.email}</span>
                            </div>
                        ) : null}
                        {!branch.phone && !branch.email && (
                            <p className="text-xs text-muted-foreground/50 italic">{t('noContact')}</p>
                        )}
                    </div>

                    {/* Hours */}
                    <p className="text-xs text-muted-foreground">
                        {getHoursSummary(branch.openingHours)}
                    </p>
                </BaseCardContent>

                <BaseCardFooter align="end">
                    {/* Mobile: three-dots → DropDrawer */}
                    <div className="md:hidden">
                        <DropDrawer>
                            <DropDrawerTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                    aria-label={t('moreOptionsAria')}
                                >
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropDrawerTrigger>
                            <DropDrawerContent align="end">
                                <DropDrawerGroup>
                                    <DropDrawerItem
                                        className="text-xs"
                                        onSelect={() => { }}
                                        disabled
                                        title={tNav('comingSoon')}
                                    >
                                        <Edit className="h-3.5 w-3.5 mr-2" />
                                        {t('editAria')}
                                    </DropDrawerItem>
                                </DropDrawerGroup>
                                <DropDrawerSeparator />
                                <DropDrawerGroup>
                                    <DropDrawerItem
                                        className="text-xs"
                                        onSelect={() => setTransferOpen(true)}
                                    >
                                        <ArrowRightLeft className="h-3.5 w-3.5 mr-2" />
                                        {t('transferStock')}
                                    </DropDrawerItem>
                                </DropDrawerGroup>
                                <DropDrawerSeparator />
                                <DropDrawerGroup>
                                    <DropDrawerItem
                                        className="text-xs text-destructive focus:text-destructive"
                                        onSelect={() => { }}
                                        disabled
                                        title={tNav('comingSoon')}
                                    >
                                        <Trash2 className="h-3.5 w-3.5 mr-2" />
                                        {t('deleteAria')}
                                    </DropDrawerItem>
                                </DropDrawerGroup>
                            </DropDrawerContent>
                        </DropDrawer>
                    </div>

                    {/* md+: individual action buttons */}
                    <div className="hidden md:flex items-center gap-0.5">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                            aria-label={t('editAria')}
                            title={tNav('comingSoon')}
                            disabled
                        >
                            <Edit className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden lg:inline">{t('editAria')}</span>
                        </Button>

                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                            aria-label={t('transferStock')}
                            onClick={() => setTransferOpen(true)}
                        >
                            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden lg:inline">{t('transferStock')}</span>
                        </Button>

                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 px-2 text-xs text-destructive/60 hover:text-destructive hover:bg-destructive/10"
                            aria-label={t('deleteAria')}
                            title={tNav('comingSoon')}
                            disabled
                        >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden lg:inline">{t('deleteAria')}</span>
                        </Button>
                    </div>
                </BaseCardFooter>
            </BaseCard>

            {/* Controlled transfer dialog — rendered outside DropDrawer to avoid Radix auto-close conflict */}
            <BranchTransferDialog
                branchId={branch.id}
                branchName={branch.name}
                storeId={storeId}
                open={transferOpen}
                onOpenChange={setTransferOpen}
            />
        </>
    );
}
