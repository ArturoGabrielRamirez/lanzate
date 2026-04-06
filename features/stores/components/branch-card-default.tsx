"use client";

import { ArrowRightLeft, ArrowUpRight, Calendar, ChevronDown, Edit, Mail, MapPin, MoreHorizontal, Phone, Star, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import {
    BaseCard,
    BaseCardContent,
    BaseCardExpandable,
    BaseCardFooter,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Title } from "@/features/global/components/typography/title/title";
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
import { DeleteBranchDialog } from "@/features/stores/components/delete-branch-dialog";
import { EditBranchForm } from "@/features/stores/components/edit-branch-form";
import { OpeningHoursCardDisplay } from "@/features/stores/components/opening-hours-card-display";
import type { BranchCardRowProps } from "@/features/stores/types";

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
export function BranchCardDefault({ branch, storeId, subdomain }: BranchCardRowProps) {
    const t = useTranslations('store.branches');
    const locale = useLocale();
    const [transferOpen, setTransferOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [expanded, setExpanded] = useState(false);

    const detailHref = `/${locale}/stores/${subdomain}/operations/branches/${branch.id}`;

    return (
        <>
            <BaseCard
                variant="default"
                padding="none"
                rounded="md"
                hover="muted"
                layout="column"
                divided
                expandable
                expanded={expanded}
                onExpandedChange={setExpanded}
                className="overflow-hidden"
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
                        <Link href={detailHref} className="hover:underline underline-offset-2">
                            {branch.name}
                        </Link>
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
                            <Typography variant="muted">{branch.address}</Typography>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <Typography variant="muted">{t('noAddress')}</Typography>
                        </div>
                    )}
                </BaseCardContent>

                <BaseCardExpandable>
                    <div className="flex flex-col gap-2 px-4 pb-3 pt-2 border-t border-border/50">
                        {/* Contact */}
                        <div className="flex flex-col gap-1">
                            {branch.phone ? (
                                <div className="flex items-center gap-1.5">
                                    <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{branch.phone}</Typography>
                                </div>
                            ) : null}
                            {branch.email ? (
                                <div className="flex items-center gap-1.5">
                                    <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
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

                        {/* Hours */}
                        <div className="flex items-start gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                            <OpeningHoursCardDisplay openingHours={branch.openingHours} variant="pills" />
                        </div>

                        {/* Creation date */}
                        <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <Typography variant="muted">
                                {Intl.DateTimeFormat("ES-ar", {}).format(branch.createdAt)}
                            </Typography>
                        </div>
                    </div>
                </BaseCardExpandable>

                <BaseCardFooter align="end">
                    {/* Expand toggle */}
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={expanded ? t('collapseAria') : t('expandAria')}
                        onClick={() => setExpanded(v => !v)}
                    >
                        <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
                    </Button>

                    {/* Actions */}
                    <div className="flex items-center gap-1">
                        {/* Nav button — always visible */}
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

                        {/* Mobile: three-dots → DropDrawer */}
                        <div className="md:hidden">
                            <DropDrawer>
                                <DropDrawerTrigger asChild>
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={t('moreOptionsAria')}
                                    >
                                        <MoreHorizontal className="h-4 w-4" />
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
                                            onSelect={() => setDeleteOpen(true)}
                                        >
                                            <Trash2 className="h-3.5 w-3.5 mr-2" />
                                            {t('deleteAria')}
                                        </DropDrawerItem>
                                    </DropDrawerGroup>
                                </DropDrawerContent>
                            </DropDrawer>
                        </div>

                        {/* md+: individual action buttons */}
                        <div className="hidden md:flex items-center gap-1">
                            <EditBranchForm
                                branchId={branch.id}
                                storeId={storeId}
                                trigger={
                                    <Button
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={t('editAria')}
                                        tooltip={t('editAria')}
                                    >
                                        <Edit />
                                    </Button>
                                }
                            />
                            <Button
                                variant="outline"
                                size="icon-sm"
                                aria-label={t('transferStock')}
                                tooltip={t('transferStock')}
                                onClick={() => setTransferOpen(true)}
                            >
                                <ArrowRightLeft />
                            </Button>
                            <Button
                                variant="destructive"
                                size="icon-sm"
                                aria-label={t('deleteAria')}
                                tooltip={t('deleteAria')}
                                className="border-destructive"
                                onClick={() => setDeleteOpen(true)}
                            >
                                <Trash2 />
                            </Button>
                        </div>
                    </div>
                </BaseCardFooter>
            </BaseCard>

            {/* Dialogs rendered outside DropDrawer to avoid Radix auto-close conflict */}
            <BranchTransferDialog
                branchId={branch.id}
                branchName={branch.name}
                storeId={storeId}
                open={transferOpen}
                onOpenChange={setTransferOpen}
            />
            <DeleteBranchDialog
                branchId={branch.id}
                storeId={storeId}
                branchName={branch.name}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}
