"use client";

import { ArrowRightLeft, Edit, Mail, MapPin, MoreHorizontal, Phone, Star, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import {
    BaseCard,
    BaseCardContent,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import {
    DropDrawer,
    DropDrawerContent,
    DropDrawerGroup,
    DropDrawerItem,
    DropDrawerSeparator,
    DropDrawerTrigger,
} from "@/features/shadcn/components/ui/dropdrawer";
import { BranchTransferDialog } from "@/features/stores/components/branch-transfer-dialog";
import type { BranchCardRowProps } from "@/features/stores/types";
import type { Branch, OpeningHours } from "@/features/stores/types/branch";

/**
 * BranchCardRow Component
 *
 * Single branch row in the admin list. Shows name (with isMain badge),
 * address, contact info, hours summary, and action menu.
 */
export function BranchCardRow({ branch, storeId }: BranchCardRowProps) {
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
                rounded="xl"
                hover="muted"
                layout="row"
                className="border border-border/60 bg-card ring-1 ring-border/30 transition-shadow hover:shadow-sm"
            >
                <BaseCardContent className="flex w-full items-center gap-2 px-4 py-3">
                    {/* Branch: name + isMain badge */}
                    <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
                        {branch.isMain && (
                            <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30"
                                title={t('mainTitle')}
                            >
                                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                            </span>
                        )}
                        {!branch.isMain && (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted/50">
                                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
                            </span>
                        )}
                        <div>
                            <p className="text-sm font-semibold leading-tight tracking-tight">
                                {branch.name}
                            </p>
                            {branch.isMain && (
                                <Badge
                                    variant="outline"
                                    className="mt-0.5 h-4 px-1.5 text-[9px] font-bold uppercase tracking-widest text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 dark:text-amber-400"
                                >
                                    {t('mainBadge')}
                                </Badge>
                            )}
                        </div>
                    </div>

                    {/* Address */}
                    <div className="flex flex-1 items-center gap-1.5 min-w-0">
                        {branch.address ? (
                            <>
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <p
                                    className="truncate text-xs text-muted-foreground"
                                    title={branch.address}
                                >
                                    {branch.address}
                                </p>
                            </>
                        ) : (
                            <p className="text-xs text-muted-foreground/50 italic">
                                {t('noAddress')}
                            </p>
                        )}
                    </div>

                    {/* Contact */}
                    <div className="flex flex-1 flex-col gap-0.5 min-w-0">
                        {branch.phone ? (
                            <div className="flex items-center gap-1.5">
                                <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground truncate">
                                    {branch.phone}
                                </span>
                            </div>
                        ) : null}
                        {branch.email ? (
                            <div className="flex items-center gap-1.5">
                                <Mail className="h-3 w-3 shrink-0 text-muted-foreground" />
                                <span className="text-xs text-muted-foreground truncate">
                                    {branch.email}
                                </span>
                            </div>
                        ) : null}
                        {!branch.phone && !branch.email && (
                            <p className="text-xs text-muted-foreground/50 italic">
                                {t('noContact')}
                            </p>
                        )}
                    </div>

                    {/* Schedule */}
                    <div className="flex flex-1 items-center min-w-0">
                        <p className="text-xs text-muted-foreground truncate">
                            {getHoursSummary(branch.openingHours)}
                        </p>
                    </div>

                    {/* Actions */}
                    <div className="flex w-[100px] shrink-0 items-center justify-end gap-1">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            aria-label={t('editAria')}
                            title={tNav('comingSoon')}
                            disabled
                        >
                            <Edit className="h-4 w-4" />
                        </Button>

                        <DropDrawer>
                            <DropDrawerTrigger asChild>
                                <Button
                                    variant="ghost"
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
                                        <div className="flex items-center gap-2">
                                            <ArrowRightLeft className="h-3.5 w-3.5 mr-2" />
                                            {t('transferStock')}
                                        </div>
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
                </BaseCardContent>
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
