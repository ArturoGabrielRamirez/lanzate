"use client";

import { ArrowRightLeft, ArrowUpRight, Calendar, ChevronDown, Edit, Mail, MapPin, MoreHorizontal, Phone, Star, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import {
    BaseCard,
    BaseCardContent,
    BaseCardExpandable,
    BaseCardFooter,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Typography } from "@/features/global/components/typography/typography/typography";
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
import { EditBranchForm } from "@/features/stores/components/edit-branch-form";
import type { BranchCardRowProps } from "@/features/stores/types";
import type { Branch, OpeningHours } from "@/features/stores/types/branch";

/**
 * BranchCardRow Component
 *
 * Single branch row in the admin list. Shows name (with isMain badge),
 * address, contact info, hours summary, and action menu.
 */
export function BranchCardRow({ branch, storeId, subdomain }: BranchCardRowProps) {
    const t = useTranslations('store.branches');
    const locale = useLocale();
    const [transferOpen, setTransferOpen] = useState(false);
    const [expanded, setExpanded] = useState(false);

    const detailHref = `/${locale}/stores/${subdomain}/operations/branches/${branch.id}`;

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
                rounded="md"
                hover="muted"
                layout="row"
                expandable
                expanded={expanded}
                onExpandedChange={setExpanded}
            >
                <BaseCardHeader
                    icon={
                        <span className={cn(
                            "rounded-md p-1.5 md:p-2 aspect-square block",
                            branch.isMain && "bg-amber-500/30",
                            !branch.isMain && "bg-primary/30"
                        )}>
                            {branch.isMain ? <Star /> : <Store />}
                        </span>
                    }
                    title={<Link href={detailHref} className="hover:underline underline-offset-2">{branch.name}</Link>}
                    description={Intl.DateTimeFormat("ES-ar", {}).format(branch.createdAt)}
                />
                <BaseCardContent className="hidden md:block">
                    {branch.address ? (
                        <div className="flex flex-1 items-center gap-1.5 min-w-0">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <p
                                className="truncate text-xs text-muted-foreground"
                                title={branch.address}
                            >
                                {branch.address}
                            </p>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                            <MapPin className="size-4 text-muted-foreground" />
                            <Typography variant="muted">
                                {t('noAddress')}
                            </Typography>
                        </div>
                    )}

                    {branch.phone ? (
                        <div className="flex items-center gap-1.5">
                            <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
                            <Typography variant="muted">
                                {branch.phone}
                            </Typography>
                        </div>
                    ) : null}

                    {branch.email ? (
                        <div className="flex items-center gap-1.5">
                            <Mail className="h-3 w-3 shrink-0 text-muted-foreground" />
                            <Typography variant="muted">
                                {branch.email}
                            </Typography>
                        </div>
                    ) : null}

                    {!branch.phone && !branch.email && (
                        <div className="flex items-center gap-2">
                            <Mail className="size-4 text-muted-foreground" />
                            <Typography variant="muted">
                                {t('noContact')}
                            </Typography>
                        </div>
                    )}

                    <div className="flex items-center gap-2">
                        <Calendar className="size-4 text-muted-foreground" />
                        <Typography variant="muted">
                            {getHoursSummary(branch.openingHours)}
                        </Typography>
                    </div>
                </BaseCardContent>
                <BaseCardFooter>

                    <Button
                        className="md:hidden"
                        size="icon-sm"
                        variant="outline"
                        aria-label={expanded ? t('collapseAria') : t('expandAria')}
                        onClick={() => setExpanded(v => !v)}
                    >
                        <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
                    </Button>

                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={t('viewDetailAria')}
                        tooltip={t('viewDetailAria')}
                        asChild
                    >
                        <Link href={detailHref}>
                            <ArrowUpRight className="h-4 w-4" />
                        </Link>
                    </Button>

                    <DropDrawer>
                        <DropDrawerTrigger asChild>
                            <Button
                                variant="outline"
                                size="icon-sm"
                                aria-label={t('moreOptionsAria')}
                                className="md:hidden"
                            >
                                <MoreHorizontal />
                            </Button>
                        </DropDrawerTrigger>
                        <DropDrawerContent align="end">
                            <DropDrawerGroup>
                                <EditBranchForm
                                    branchId={branch.id}
                                    storeId={storeId}
                                    trigger={
                                        <DropDrawerItem className="text-xs" onSelect={() => { }}>
                                            <Edit className="h-3.5 w-3.5 mr-2" />
                                            {t('editAria')}
                                        </DropDrawerItem>
                                    }
                                />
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
                                >
                                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                                    {t('deleteAria')}
                                </DropDrawerItem>
                            </DropDrawerGroup>
                        </DropDrawerContent>
                    </DropDrawer>

                    {/* md+: individual action buttons */}
                    <div className="hidden md:flex items-center gap-2">
                        <EditBranchForm
                            branchId={branch.id}
                            storeId={storeId}
                            trigger={
                                <Button
                                    variant="outline"
                                    size="icon"
                                    aria-label={t('editAria')}
                                    tooltip={t('editAria')}
                                >
                                    <Edit />
                                </Button>
                            }
                        />

                        <Button
                            variant="outline"
                            size="icon"
                            aria-label={t('transferStock')}
                            tooltip={t('transferStock')}
                            onClick={() => setTransferOpen(true)}
                        >
                            <ArrowRightLeft />
                        </Button>

                        <Button
                            variant="destructive"
                            size="icon"
                            className="text-destructive/60 hover:text-destructive hover:bg-destructive/10 border-destructive/60"
                            aria-label={t('deleteAria')}
                            tooltip={t('deleteAria')}
                            disabled
                        >
                            <Trash2 />
                        </Button>
                    </div>
                </BaseCardFooter>

                <BaseCardExpandable>
                    <div className="flex flex-col gap-2 px-4 pb-3 pt-2 border-t border-border/50">
                        {branch.address ? (
                            <div className="flex items-start gap-1.5 min-w-0">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                                <p className="text-xs text-muted-foreground leading-snug">{branch.address}</p>
                            </div>
                        ) : (
                            <div className="flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <Typography variant="muted">{t('noAddress')}</Typography>
                            </div>
                        )}

                        <div className="flex flex-col gap-1">
                            {branch.phone ? (
                                <div className="flex items-center gap-1.5">
                                    <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{branch.phone}</Typography>
                                </div>
                            ) : null}
                            {branch.email ? (
                                <div className="flex items-center gap-1.5">
                                    <Mail className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{branch.email}</Typography>
                                </div>
                            ) : null}
                            {!branch.phone && !branch.email && (
                                <div className="flex items-center gap-1.5">
                                    <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{t('noContact')}</Typography>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <Typography variant="muted">{getHoursSummary(branch.openingHours)}</Typography>
                        </div>
                    </div>
                </BaseCardExpandable>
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
