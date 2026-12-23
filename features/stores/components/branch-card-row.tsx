"use client";

import { ArrowRightLeft, Banknote, Calendar, Clock3, Edit, Eye, Mail, MapPin, Phone, Star, Store, Trash2, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
    BaseCardContent,
    BaseCardExpandable,
    BaseCardFooter,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { ExpandToggleButton } from "@/features/global/components/button/expand-toggle-button";
import { IndustrialTableRow } from "@/features/global/components/industrial-table";
import { RowActions } from "@/features/global/components/row-actions/row-actions";
import { Text } from "@/features/global/components/typography/text/text";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from "@/features/global/constants/row-actions.constants";
import { formatDisplayDate } from "@/features/global/utils/format-display-date";
import { TransferStockDialog } from "@/features/products/components/inventory/transfer-stock-dialog";
import { cn } from "@/features/shadcn/utils/cn";
import { setMainBranchAction } from "@/features/stores/actions/set-main-branch.action";
import { DeleteBranchDialog } from "@/features/stores/components/delete-branch-dialog";
import { EditBranchForm } from "@/features/stores/components/edit-branch-form";
import { OpeningHoursCardDisplay } from "@/features/stores/components/opening-hours-card-display";
import { BRANCH_ROW_GRID_CLASSNAME } from "@/features/stores/constants";
import type { BranchCardRowProps } from "@/features/stores/types";
import { Link } from "@/i18n/navigation";

/**
 * BranchCardRow Component
 *
 * Single branch row in the admin list. Uses the same BaseCard grid pattern
 * as ProductCardRow: explicit grid-cols override, divided, grainy, hover="primary".
 *
 * Desktop grid: Branch name | Address | Contact | Hours | Actions
 * Mobile: header only (name + icon), details revealed via expandable section.
 */
export function BranchCardRow({
    branch,
    summary = { cashRegisterCount: 0, openShiftCount: 0, activeEmployeeCount: 0 },
    storeId,
    subdomain,
    canManageStock = true,
}: BranchCardRowProps) {
    const t = useTranslations('store.branches');
    const [editOpen, setEditOpen] = useState(false);
    // Controlled dialog has no trigger, so the element that had focus gets it back on close
    const editOpenerRef = useRef<HTMLElement | null>(null);
    const [transferOpen, setTransferOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [isSettingMain, startSetMainTransition] = useTransition();

    const detailPath = `/stores/${subdomain}/operations/branches/${branch.id}` as const;
    const createdAt = formatDisplayDate(branch.createdAt);
    const expandableId = `branch-${branch.id}`;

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

            <IndustrialTableRow
              gridClassName={BRANCH_ROW_GRID_CLASSNAME}
              expandable
              expanded={expanded}
              onExpandedChange={setExpanded}
            >
                {/* Col 1: Branch icon + name + date */}
                <BaseCardHeader
                    icon={
                        <Avatar shape="square" alt={branch.name}>
                            <div className={cn(
                                "flex h-full w-full items-center justify-center",
                                branch.isMain ? "bg-warning/20" : "bg-primary/20"
                            )}>
                                {branch.isMain
                                    ? <Star className="h-4 w-4 text-warning-text" />
                                    : <Store className="h-4 w-4 text-primary" />
                                }
                            </div>
                        </Avatar>
                    }
                    title={
                        <span className="flex min-w-0 items-center gap-2">
                            <Link href={detailPath} className="min-w-0 truncate hover:underline underline-offset-2 text-sm font-medium">
                                {branch.name}
                            </Link>
                            {branch.isMain && (
                                <Badge variant="outline" size="sm" className="shrink-0">
                                    {t('mainBadge')}
                                </Badge>
                            )}
                        </span>
                    }
                    description={<span className="text-xs text-muted-foreground">{createdAt}</span>}
                />

                {/* Col 2: Address */}
                <BaseCardContent className="hidden md:flex flex-col justify-center gap-1">
                    {branch.address ? (
                        <div className="flex items-center gap-1.5 min-w-0">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <Text size="caption" truncate title={branch.address ?? undefined}>
                                {branch.address}
                            </Text>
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
                    <RowActions
                        menuTitle={t('moreOptionsAria')}
                        menuDescription={[branch.name, branch.address || branch.email || t('noAddress')].join(' · ')}
                        actions={[
                            { key: 'view', kind: 'view', label: t('viewDetailAria'), icon: <Eye />, href: detailPath },
                            {
                                key: 'edit',
                                kind: 'edit',
                                label: t('editAria'),
                                icon: <Edit />,
                                shortcut: 'E',
                                onSelect: () => {
                                    editOpenerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
                                    setEditOpen(true);
                                },
                            },
                            {
                                key: 'transfer',
                                label: t('transferStock'),
                                icon: <ArrowRightLeft />,
                                hidden: !canManageStock,
                                onSelect: () => setTransferOpen(true),
                            },
                            {
                                key: 'set-main',
                                label: t('setMainAria'),
                                icon: <Star />,
                                // State of the item, not a permission: drawn disabled with the reason
                                disabled: branch.isMain || isSettingMain,
                                disabledReason: branch.isMain ? t('alreadyMain') : undefined,
                                onSelect: handleSetMain,
                            },
                            {
                                key: 'delete',
                                label: t('deleteAria'),
                                icon: <Trash2 />,
                                destructive: true,
                                onSelect: () => setDeleteOpen(true),
                            },
                        ]}
                    />

                    {/* Expand chevron: details stay available on every screen size */}
                    <ExpandToggleButton
                      variant={ROW_ACTION_BUTTON_VARIANT}
                      size={ROW_ACTION_BUTTON_SIZE}
                      isExpanded={expanded}
                      onToggle={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
                      aria-label={expanded ? t('collapseAria') : t('expandAria')}
                      aria-controls={expandableId}
                      data-row-interactive="true"
                    />
                </BaseCardFooter>

                {/* Extra activity summary on every screen size. Address, contact and hours
                    are also shown only on mobile, where their desktop columns are hidden. */}
                <BaseCardExpandable id={expandableId}>
                    <div className="grid gap-4 border-t border-border/50 px-4 pb-3 pt-3">
                        <div className="flex flex-col gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                {t('activitySummary')}
                            </span>
                            <div className="grid grid-cols-3 gap-2">
                                <div className="flex min-w-0 items-center gap-2 rounded-md border border-border/60 px-3 py-2">
                                    <Banknote className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    <div className="min-w-0">
                                        <div className="text-sm font-semibold tabular-nums">{summary.cashRegisterCount}</div>
                                        <div className="truncate text-[10px] text-muted-foreground">{t('cashRegisters')}</div>
                                    </div>
                                </div>
                                <div className="flex min-w-0 items-center gap-2 rounded-md border border-border/60 px-3 py-2">
                                    <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    <div className="min-w-0">
                                        <div className="text-sm font-semibold tabular-nums">{summary.activeEmployeeCount}</div>
                                        <div className="truncate text-[10px] text-muted-foreground">{t('activeEmployees')}</div>
                                    </div>
                                </div>
                                <div className="flex min-w-0 items-center gap-2 rounded-md border border-border/60 px-3 py-2">
                                    <Clock3 className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    <div className="min-w-0">
                                        <div className="text-sm font-semibold tabular-nums">{summary.openShiftCount}</div>
                                        <div className="truncate text-[10px] text-muted-foreground">{t('openShifts')}</div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-1 flex flex-col gap-1 md:hidden">
                                {branch.address ? (
                                    <div className="flex items-start gap-1.5 min-w-0">
                                        <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                                        <Text size="caption" leading="snug">{branch.address}</Text>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-1.5">
                                        <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                        <Typography variant="muted">{t('noAddress')}</Typography>
                                    </div>
                                )}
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
                                <div className="flex items-start gap-1.5">
                                    <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
                                    <OpeningHoursCardDisplay openingHours={branch.openingHours} variant="pills" />
                                </div>
                            </div>
                        </div>
                    </div>
                </BaseCardExpandable>
            </IndustrialTableRow>

            {canManageStock && (
                <TransferStockDialog
                    context={{ type: "branch", branchId: branch.id, branchName: branch.name }}
                    storeId={storeId}
                    open={transferOpen}
                    onOpenChange={setTransferOpen}
                />
            )}
            <EditBranchForm
                branchId={branch.id}
                storeId={storeId}
                open={editOpen}
                onOpenChange={setEditOpen}
                onCloseAutoFocus={(event) => {
                    const opener = editOpenerRef.current;
                    if (opener?.isConnected) {
                        event.preventDefault();
                        opener.focus();
                    }
                }}
            />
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
