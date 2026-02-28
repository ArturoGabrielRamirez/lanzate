"use client";

import { Edit, Mail, MapPin, MoreHorizontal, Phone, Star, Trash2 } from "lucide-react";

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
import type { Branch } from "@/features/stores/types/branch";
import type { OpeningHours } from "@/features/stores/types/branch";

interface BranchCardRowProps {
    branch: Branch;
}

/**
 * Returns a readable summary of the opening hours JSON.
 * e.g. "5 días abierto" or "Sin horario"
 */
function getOpeningHoursSummary(raw: Branch["openingHours"]): string {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "Sin horario";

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
        if (openDays === 0) return "Cerrado";
        if (openDays === 7) return "Todos los días";

        // Show time range from the first open weekday
        const firstOpen = days.find((d) => d?.isOpen);
        if (firstOpen?.openTime && firstOpen?.closeTime) {
            return `${openDays} día${openDays !== 1 ? "s" : ""} · ${firstOpen.openTime}–${firstOpen.closeTime}`;
        }
        return `${openDays} día${openDays !== 1 ? "s" : ""} abierto`;
    } catch {
        return "Sin horario";
    }
}

/**
 * BranchCardRow Component
 *
 * Single branch row in the admin list. Shows name (with isMain badge),
 * address, contact info, hours summary, and action menu.
 */
export function BranchCardRow({ branch }: BranchCardRowProps) {
    return (
        <BaseCard
            variant="default"
            padding="none"
            rounded="xl"
            hover="muted"
            layout="row"
            className="border border-border/60 bg-card ring-1 ring-border/30 transition-shadow hover:shadow-sm"
        >
            <BaseCardContent className="flex w-full items-center gap-2 px-4 py-3">
                {/* Sucursal: name + isMain badge */}
                <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
                    {branch.isMain && (
                        <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30"
                            title="Sucursal principal"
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
                                Principal
                            </Badge>
                        )}
                    </div>
                </div>

                {/* Dirección */}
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
                            Sin dirección
                        </p>
                    )}
                </div>

                {/* Contacto */}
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
                            Sin contacto
                        </p>
                    )}
                </div>

                {/* Horario */}
                <div className="flex flex-1 items-center min-w-0">
                    <p className="text-xs text-muted-foreground truncate">
                        {getOpeningHoursSummary(branch.openingHours)}
                    </p>
                </div>

                {/* Acciones */}
                <div className="flex w-[100px] shrink-0 items-center justify-end gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                        aria-label="Editar sucursal"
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
                                aria-label="Más opciones"
                            >
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropDrawerTrigger>
                        <DropDrawerContent align="end">
                            <DropDrawerGroup>
                                <DropDrawerItem
                                    className="text-xs"
                                    onSelect={() => {}}
                                    disabled
                                >
                                    <Edit className="h-3.5 w-3.5 mr-2" />
                                    Editar sucursal
                                </DropDrawerItem>
                            </DropDrawerGroup>
                            <DropDrawerSeparator />
                            <DropDrawerGroup>
                                <DropDrawerItem
                                    className="text-xs text-destructive focus:text-destructive"
                                    onSelect={() => {}}
                                    disabled
                                >
                                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                                    Eliminar sucursal
                                </DropDrawerItem>
                            </DropDrawerGroup>
                        </DropDrawerContent>
                    </DropDrawer>
                </div>
            </BaseCardContent>
        </BaseCard>
    );
}
