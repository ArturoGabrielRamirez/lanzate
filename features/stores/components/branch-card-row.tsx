"use client";

import { ArrowRightLeft, ArrowUpRight, Calendar, ChevronDown, Edit, Mail, MapPin, MoreHorizontal, Phone, Star, Store, Trash2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Avatar } from "@/features/global/components/avatar/avatar";
import {
    BaseCard,
    BaseCardContent,
    BaseCardExpandable,
    BaseCardFooter,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { WithShortcut } from "@/features/global/components/keyboard-shortcuts/shortcut-hint";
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
 * BranchCardRow Component
 *
 * Single branch row in the admin list. Uses the same BaseCard grid pattern
 * as ProductCardRow: explicit grid-cols override, divided, grainy, hover="primary".
 *
 * Desktop grid: Branch name | Address | Contact | Hours | Actions
 * Mobile: header only (name + icon), details revealed via expandable section.
 */
export function BranchCardRow({ branch, storeId, subdomain, canManageStock = true }: BranchCardRowProps) {
    const t = useTranslations('store.branches');
    const locale = useLocale();
    const [transferOpen, setTransferOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [isSettingMain, startSetMainTransition] = useTransition();

    const detailHref = `/${locale}/stores/${subdomain}/operations/branches/${branch.id}`;
    const createdAt = Intl.DateTimeFormat("ES-ar", {}).format(branch.createdAt);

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
            {false && (
            <BaseCard
                variant="default"
                rounded="md"
                hover="primary"
                layout="row"
                size="sm"
                divided
                grainy
                expandable
                expanded={expanded}
                onExpandedChange={setExpanded}
                padding="none"
                columnGap="none"
                className={cn(
                    '*:data-[slot=base-card-content]:border-l-0',
                    'md:grid! md:grid-cols-[2fr_1.5fr_1fr_1.5fr_160px]',
                    'md:*:data-[slot=base-card-content]:border-l',
                )}
            >
                {/* Col 1: Branch icon + name + date */}
                <BaseCardHeader
                    icon={
                        <Avatar shape="square" alt={branch.name}>
                            <div className={cn(
                                "flex h-full w-full items-center justify-center",
                                branch.isMain ? "bg-amber-500/20" : "bg-primary/20"
                            )}>
                                {branch.isMain
                                    ? <Star className="h-4 w-4 text-amber-500" />
                                    : <Store className="h-4 w-4 text-primary" />
                                }
                            </div>
                        </Avatar>
                    }
                    title={
                        <Link href={detailHref} className="hover:underline underline-offset-2 text-sm font-medium">
                            {branch.name}
                        </Link>
                    }
                    description={<span className="text-xs text-muted-foreground">{createdAt}</span>}
                />

                {/* Col 2: Address */}
                <BaseCardContent className="hidden md:flex flex-col justify-center gap-1">
                    {branch.address ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <p className="truncate text-xs text-muted-foreground" title={branch.address ?? undefined}>
                                {branch.address}
                            </p>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <Typography variant="muted">{t('noAddress')}</Typography>
                        </div>
                    )}
                </BaseCardContent>

                {/* Col 3: Contact (phone + email) */}
                <BaseCardContent className="hidden md:flex flex-col justify-center gap-1">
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
                </BaseCardContent>

                {/* Col 4: Opening hours */}
                <BaseCardContent className="hidden md:flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <OpeningHoursCardDisplay openingHours={branch.openingHours} variant="compact" />
                </BaseCardContent>

                {/* Col 5: Actions */}
                <BaseCardFooter align="center" className="gap-1.5">
                    {/* Mobile: DropDrawer for edit/transfer/delete */}
                    <DropDrawer>
                        <DropDrawerTrigger asChild>
                            <Button
                                variant="outline"
                                size="icon-sm"
                                aria-label={t('moreOptionsAria')}
                                className="md:hidden"
                                data-row-interactive="true"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <MoreHorizontal />
                            </Button>
                        </DropDrawerTrigger>
                        <DropDrawerContent>
                            <DropDrawerLabel className="flex flex-col">
                                <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">{branch.name}</Typography>
                                <Typography as="span" variant="muted" className="font-mono text-xs">{branch.address ?? branch.email ?? ''}</Typography>
                            </DropDrawerLabel>
                            <DropDrawerSeparator />
                            <DropDrawerGroup>
                                <DropDrawerItem asChild>
                                    <Link href={detailHref}>
                                        <ArrowUpRight className="h-4 w-4 mr-2" />
                                        {t('viewDetailAria')}
                                    </Link>
                                </DropDrawerItem>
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

                    {/* Desktop: individual action buttons */}
                    <div className="hidden md:flex items-center gap-1.5">
                        <WithShortcut letter="E">
                            <EditBranchForm
                                branchId={branch.id}
                                storeId={storeId}
                                trigger={
                                    <Button
                                        variant="outline"
                                        size="icon-xs"
                                        aria-label={t('editAria')}
                                        tooltip={t('editAria')}
                                        data-row-interactive="true"
                                        data-keyboard-edit="true"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <Edit className="h-3.5 w-3.5" />
                                    </Button>
                                }
                            />
                        </WithShortcut>
                        {canManageStock && (
                            <Button
                                variant="outline"
                                size="icon-xs"
                                aria-label={t('transferStock')}
                                tooltip={t('transferStock')}
                                data-row-interactive="true"
                                onClick={(e) => { e.stopPropagation(); setTransferOpen(true); }}
                            >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                            </Button>
                        )}
                        {!branch.isMain && (
                            <Button
                                variant="outline"
                                size="icon-xs"
                                aria-label={t('setMainAria')}
                                tooltip={t('setMainAria')}
                                data-row-interactive="true"
                                disabled={isSettingMain}
                                onClick={(e) => { e.stopPropagation(); handleSetMain(); }}
                            >
                                <Star className="h-3.5 w-3.5" />
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            size="icon-xs"
                            className="text-destructive/60 hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                            aria-label={t('deleteAria')}
                            tooltip={t('deleteAria')}
                            data-row-interactive="true"
                            onClick={(e) => { e.stopPropagation(); setDeleteOpen(true); }}
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                    </div>

                    {/* View detail — always visible */}
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={t('viewDetailAria')}
                        tooltip={t('viewDetailAria')}
                        asChild
                        data-row-interactive="true"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <Link href={detailHref}>
                            <ArrowUpRight className="h-4 w-4" />
                        </Link>
                    </Button>

                    {/* Mobile: expand chevron — always rightmost */}
                    <Button
                        className="md:hidden"
                        size="icon-sm"
                        variant="outline"
                        aria-label={expanded ? t('collapseAria') : t('expandAria')}
                        onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
                    >
                        <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
                    </Button>
                </BaseCardFooter>

                {/* Mobile expandable — address, contact, hours */}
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
                            {branch.phone && (
                                <div className="flex items-center gap-1.5">
                                    <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{branch.phone}</Typography>
                                </div>
                            )}
                            {branch.email && (
                                <div className="flex items-center gap-1.5">
                                    <Mail className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{branch.email}</Typography>
                                </div>
                            )}
                            {!branch.phone && !branch.email && (
                                <div className="flex items-center gap-1.5">
                                    <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{t('noContact')}</Typography>
                                </div>
                            )}
                        </div>
                        <div className="flex items-start gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                            <OpeningHoursCardDisplay openingHours={branch.openingHours} variant="pills" />
                        </div>
                    </div>
                </BaseCardExpandable>
            </BaseCard>
            )}

            <BaseCard
                variant="outline"
                rounded="none"
                hover="muted"
                layout="row"
                size="sm"
                divided
                expandable
                expanded={expanded}
                onExpandedChange={setExpanded}
                padding="none"
                columnGap="none"
                className={cn(
                    'border-0 shadow-none',
                    '*:data-[slot=base-card-content]:border-l-0',
                    'md:grid! md:grid-cols-[2fr_1.5fr_1fr_1.5fr_160px]',
                    'md:*:data-[slot=base-card-content]:border-l',
                )}
            >
                {/* Col 1: Branch icon + name + date */}
                <BaseCardHeader
                    icon={
                        <Avatar shape="square" alt={branch.name}>
                            <div className={cn(
                                "flex h-full w-full items-center justify-center",
                                branch.isMain ? "bg-amber-500/20" : "bg-primary/20"
                            )}>
                                {branch.isMain
                                    ? <Star className="h-4 w-4 text-amber-500" />
                                    : <Store className="h-4 w-4 text-primary" />
                                }
                            </div>
                        </Avatar>
                    }
                    title={
                        <Link href={detailHref} className="hover:underline underline-offset-2 text-sm font-medium">
                            {branch.name}
                        </Link>
                    }
                    description={<span className="text-xs text-muted-foreground">{createdAt}</span>}
                />

                {/* Col 2: Address */}
                <BaseCardContent className="hidden md:flex flex-col justify-center gap-1">
                    {branch.address ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <p className="truncate text-xs text-muted-foreground" title={branch.address ?? undefined}>
                                {branch.address}
                            </p>
                        </div>
                    ) : (
                        <div className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <Typography variant="muted">{t('noAddress')}</Typography>
                        </div>
                    )}
                </BaseCardContent>

                {/* Col 3: Contact (phone + email) */}
                <BaseCardContent className="hidden md:flex flex-col justify-center gap-1">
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
                </BaseCardContent>

                {/* Col 4: Opening hours */}
                <BaseCardContent className="hidden md:flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <OpeningHoursCardDisplay openingHours={branch.openingHours} variant="compact" />
                </BaseCardContent>

                {/* Col 5: Actions */}
                <BaseCardFooter align="center" className="gap-1.5">
                    {/* Mobile: DropDrawer for edit/transfer/delete */}
                    <DropDrawer>
                        <DropDrawerTrigger asChild>
                            <Button
                                variant="outline"
                                size="icon-sm"
                                aria-label={t('moreOptionsAria')}
                                className="md:hidden"
                                data-row-interactive="true"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <MoreHorizontal />
                            </Button>
                        </DropDrawerTrigger>
                        <DropDrawerContent>
                            <DropDrawerLabel className="flex flex-col">
                                <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">{branch.name}</Typography>
                                <Typography as="span" variant="muted" className="font-mono text-xs">{branch.address ?? branch.email ?? ''}</Typography>
                            </DropDrawerLabel>
                            <DropDrawerSeparator />
                            <DropDrawerGroup>
                                <DropDrawerItem asChild>
                                    <Link href={detailHref}>
                                        <ArrowUpRight className="h-4 w-4 mr-2" />
                                        {t('viewDetailAria')}
                                    </Link>
                                </DropDrawerItem>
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

                    {/* Desktop: individual action buttons */}
                    <div className="hidden md:flex items-center gap-1.5">
                        <WithShortcut letter="E">
                            <EditBranchForm
                                branchId={branch.id}
                                storeId={storeId}
                                trigger={
                                    <Button
                                        variant="outline"
                                        size="icon-xs"
                                        aria-label={t('editAria')}
                                        tooltip={t('editAria')}
                                        data-row-interactive="true"
                                        data-keyboard-edit="true"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <Edit className="h-3.5 w-3.5" />
                                    </Button>
                                }
                            />
                        </WithShortcut>
                        {canManageStock && (
                            <Button
                                variant="outline"
                                size="icon-xs"
                                aria-label={t('transferStock')}
                                tooltip={t('transferStock')}
                                data-row-interactive="true"
                                onClick={(e) => { e.stopPropagation(); setTransferOpen(true); }}
                            >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                            </Button>
                        )}
                        {!branch.isMain && (
                            <Button
                                variant="outline"
                                size="icon-xs"
                                aria-label={t('setMainAria')}
                                tooltip={t('setMainAria')}
                                data-row-interactive="true"
                                disabled={isSettingMain}
                                onClick={(e) => { e.stopPropagation(); handleSetMain(); }}
                            >
                                <Star className="h-3.5 w-3.5" />
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            size="icon-xs"
                            className="text-destructive/60 hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                            aria-label={t('deleteAria')}
                            tooltip={t('deleteAria')}
                            data-row-interactive="true"
                            onClick={(e) => { e.stopPropagation(); setDeleteOpen(true); }}
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                    </div>

                    {/* View detail — always visible */}
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={t('viewDetailAria')}
                        tooltip={t('viewDetailAria')}
                        asChild
                        data-row-interactive="true"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <Link href={detailHref}>
                            <ArrowUpRight className="h-4 w-4" />
                        </Link>
                    </Button>

                    {/* Mobile: expand chevron — always rightmost */}
                    <Button
                        className="md:hidden"
                        size="icon-sm"
                        variant="outline"
                        aria-label={expanded ? t('collapseAria') : t('expandAria')}
                        onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
                    >
                        <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
                    </Button>
                </BaseCardFooter>

                {/* Mobile expandable — address, contact, hours */}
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
                            {branch.phone && (
                                <div className="flex items-center gap-1.5">
                                    <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{branch.phone}</Typography>
                                </div>
                            )}
                            {branch.email && (
                                <div className="flex items-center gap-1.5">
                                    <Mail className="h-3 w-3 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{branch.email}</Typography>
                                </div>
                            )}
                            {!branch.phone && !branch.email && (
                                <div className="flex items-center gap-1.5">
                                    <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    <Typography variant="muted">{t('noContact')}</Typography>
                                </div>
                            )}
                        </div>
                        <div className="flex items-start gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                            <OpeningHoursCardDisplay openingHours={branch.openingHours} variant="pills" />
                        </div>
                    </div>
                </BaseCardExpandable>
            </BaseCard>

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
