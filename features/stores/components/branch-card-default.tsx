"use client";

import { ArrowRightLeft, ArrowUpRight, Calendar, ChevronDown, Edit, Mail, MapPin, MoreHorizontal, Phone, Star, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
    BaseCard,
    BaseCardExpandable,
    BaseCardFooter,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { TransferStockDialog } from "@/features/products/components/inventory/transfer-stock-dialog";
import {
    DropDrawer,
    DropDrawerContent,
    DropDrawerGroup,
    DropDrawerItem,
    DropDrawerLabel,
    DropDrawerSeparator,
    DropDrawerTrigger,
} from "@/features/shadcn/components/ui/dropdrawer";
import { cn } from "@/features/shadcn/utils/cn";
import { setMainBranchAction } from "@/features/stores/actions/set-main-branch.action";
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
export function BranchCardDefault({ branch, storeId, subdomain, canManageStock = true }: BranchCardRowProps) {
    const t = useTranslations('store.branches');
    const locale = useLocale();
    const [transferOpen, setTransferOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [isSettingMain, startSetMainTransition] = useTransition();

    const detailHref = `/${locale}/stores/${subdomain}/operations/branches/${branch.id}`;

    function handleSetMain() {
        startSetMainTransition(async () => {
            const result = await setMainBranchAction(branch.id, storeId);
            if (result.hasError) {
                toast.error(result.message ?? t('setMainFailed'));
                return;
            }
            toast.success(t('setMainSuccess'));
        });
    }

    return (
        <>
            <BaseCard
                variant="default"
                padding="none"
                rounded="md"
                grainy
                hover="muted"
                layout="column"
                divided
                expandable
                expanded={expanded}
                onExpandedChange={setExpanded}
                className="overflow-hidden h-full"
            >
                <BaseCardHeader
                    icon={
                        <Avatar
                            shape="square"
                            fallback={branch.isMain
                                ? <Star className="h-5 w-5 text-amber-500" />
                                : <Store className="h-5 w-5 text-muted-foreground" />
                            }
                        />
                    }
                    title={
                        <Link href={detailHref} className="hover:underline underline-offset-2">
                            {branch.name}
                        </Link>
                    }
                    description={branch.address || t('noAddress')}
                    action={branch.isMain ? (
                        <Badge
                            variant="outline"
                            showDot
                            className="font-bold uppercase tracking-widest text-amber-400 border-amber-300 bg-amber-50 dark:bg-amber-900/20 font-mono"
                        >
                            {t('mainBadge')}
                        </Badge>
                    ) : undefined}
                />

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
                    {/* Actions */}
                    <div className="flex items-center gap-3">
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
                                <DropDrawerContent>
                                    <DropDrawerLabel className="flex flex-col">
                                        <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">{branch.name}</Typography>
                                        <Typography as="span" variant="muted" className="font-mono text-xs">{branch.address ?? branch.email ?? ''}</Typography>
                                    </DropDrawerLabel>
                                    <DropDrawerSeparator />
                                    <DropDrawerGroup>
                                        <EditBranchForm
                                            branchId={branch.id}
                                            storeId={storeId}
                                            trigger={
                                                <DropDrawerItem onSelect={() => {}}>
                                                    <Edit className="h-4 w-4 mr-2" />
                                                    {t('editAria')}
                                                </DropDrawerItem>
                                            }
                                        />
                                    </DropDrawerGroup>
                                    <DropDrawerSeparator />
                                    <DropDrawerGroup>
                                        {canManageStock && (
                                            <DropDrawerItem onSelect={() => setTransferOpen(true)}>
                                                <ArrowRightLeft className="h-4 w-4 mr-2" />
                                                {t('transferStock')}
                                            </DropDrawerItem>
                                        )}
                                        {!branch.isMain && (
                                            <DropDrawerItem onSelect={handleSetMain} disabled={isSettingMain}>
                                                <Star className="h-4 w-4 mr-2" />
                                                {t('setMainAria')}
                                            </DropDrawerItem>
                                        )}
                                    </DropDrawerGroup>
                                    <DropDrawerSeparator />
                                    <DropDrawerGroup>
                                        <DropDrawerItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                                            <Trash2 className="h-4 w-4 mr-2" />
                                            {t('deleteAria')}
                                        </DropDrawerItem>
                                    </DropDrawerGroup>
                                </DropDrawerContent>
                            </DropDrawer>
                        </div>

                        {/* md+: individual action buttons */}
                        <div className="hidden md:flex items-center gap-3">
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
                            {canManageStock && (
                                <Button
                                    variant="outline"
                                    size="icon-sm"
                                    aria-label={t('transferStock')}
                                    tooltip={t('transferStock')}
                                    onClick={() => setTransferOpen(true)}
                                >
                                    <ArrowRightLeft />
                                </Button>
                            )}
                            {!branch.isMain && (
                                <Button
                                    variant="outline"
                                    size="icon-sm"
                                    aria-label={t('setMainAria')}
                                    tooltip={t('setMainAria')}
                                    disabled={isSettingMain}
                                    onClick={handleSetMain}
                                >
                                    <Star />
                                </Button>
                            )}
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

                        {/* Expand toggle — always rightmost */}
                        <Button
                            variant="outline"
                            size="icon-sm"
                            aria-label={expanded ? t('collapseAria') : t('expandAria')}
                            onClick={() => setExpanded(v => !v)}
                        >
                            <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
                        </Button>
                    </div>
                </BaseCardFooter>
            </BaseCard>

            {/* Dialogs rendered outside DropDrawer to avoid Radix auto-close conflict */}
            {canManageStock && (
                <TransferStockDialog
                    context={{ type: "branch", branchId: branch.id, branchName: branch.name }}
                    storeId={storeId}
                    open={transferOpen}
                    onOpenChange={setTransferOpen}
                />
            )}
            <DeleteBranchDialog
                branchId={branch.id}
                storeId={storeId}
                branchName={branch.name}
                subdomain={subdomain}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}
