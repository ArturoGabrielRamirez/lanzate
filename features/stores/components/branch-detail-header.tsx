import { Clock, ExternalLink, Mail, MapPin, Phone, Star, Store } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Badge } from "@/features/global/components/badge/badge";
import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { CopyButton } from "@/features/global/components/button/copy-button";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { cn } from "@/features/shadcn/utils/cn";
import { BranchEditTrigger } from "@/features/stores/components/branch-edit-trigger";
import { BranchTopProducts } from "@/features/stores/components/branch-top-products";
import { WEEK_DAY_KEYS } from "@/features/stores/constants";
import type { OpeningHours } from "@/features/stores/types/branch";
import type { BranchDetailHeaderProps } from "@/features/stores/types/branch-detail.types";


export async function BranchDetailHeader({ branch, subdomain }: BranchDetailHeaderProps) {
    const t = await getTranslations("store.branches");
    const tDetail = await getTranslations("store.branches.detail");

    const hours = (
        branch.openingHours &&
        typeof branch.openingHours === "object" &&
        !Array.isArray(branch.openingHours)
    )
        ? (branch.openingHours as unknown as OpeningHours)
        : null;

    const hoursSummary = (() => {
        if (!hours) return "";

        if (hours.isOpen24Hours) return t("hours.open24Hours");
        if (!hours.schedules || hours.schedules.length === 0) return "";

        return hours.schedules
            .map((slot) => {
                if (!slot.days || slot.days.length === 0) return null;

                // Build a compact day range label using consecutive day detection
                const sortedDays = [...slot.days].sort(
                    (a, b) => WEEK_DAY_KEYS.indexOf(a) - WEEK_DAY_KEYS.indexOf(b)
                );

                const groups: { first: string; last: string }[] = [];
                let current = {
                    first: tDetail(`days.${sortedDays[0]}`).slice(0, 3),
                    last: tDetail(`days.${sortedDays[0]}`).slice(0, 3),
                    firstIdx: WEEK_DAY_KEYS.indexOf(sortedDays[0]),
                    lastIdx: WEEK_DAY_KEYS.indexOf(sortedDays[0]),
                };

                for (let i = 1; i < sortedDays.length; i++) {
                    const currIdx = WEEK_DAY_KEYS.indexOf(sortedDays[i]);
                    if (currIdx === current.lastIdx + 1) {
                        current.last = tDetail(`days.${sortedDays[i]}`).slice(0, 3);
                        current.lastIdx = currIdx;
                    } else {
                        groups.push({ first: current.first, last: current.last });
                        current = {
                            first: tDetail(`days.${sortedDays[i]}`).slice(0, 3),
                            last: tDetail(`days.${sortedDays[i]}`).slice(0, 3),
                            firstIdx: currIdx,
                            lastIdx: currIdx,
                        };
                    }
                }
                groups.push({ first: current.first, last: current.last });

                const dayLabel = groups
                    .map((g) => (g.first === g.last ? g.first : `${g.first} – ${g.last}`))
                    .join(", ");

                return `${dayLabel}: ${slot.openTime} – ${slot.closeTime}`;
            })
            .filter(Boolean)
            .join(" · ");
    })();

    return (
        <BaseCard variant="default" rounded="md">
            <BaseCardHeader
                title={(
                    <div className="flex items-center gap-2">
                        <Title size="sm" className="capitalize">{branch.name}</Title>
                        {branch.isMain && (
                            <Badge
                                variant="outline"
                                size="sm"
                                showDot
                                className="lowercase text-amber-400 border-amber-300 bg-amber-50 dark:bg-amber-900/20"
                            >
                                <Text size="2xs">
                                    {t("mainBadge")}
                                </Text>
                            </Badge>
                        )}
                    </div>
                )}
                action={(
                    <div className="flex items-center gap-2">
                        <BranchEditTrigger branchId={branch.id} storeId={branch.storeId} />
                        <Link
                            href={`/stores/${subdomain}`}
                            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <ExternalLink className="size-3" />
                            {tDetail("goToStore")}
                        </Link>
                    </div>
                )}
                icon={(
                    <span className={cn(
                        "rounded-full p-1.5 md:p-2 block",
                        branch.isMain ? "bg-amber-500/30" : "bg-primary/30"
                    )}>
                        {branch.isMain
                            ? <Star className="size-4 md:size-5 fill-amber-500 text-amber-500" />
                            : <Store className="size-4 md:size-5 fill-primary text-primary" />
                        }
                    </span>
                )}
            />

            <BaseCardContent className="pt-0 flex flex-col gap-4">
                <div className="grid grid-cols-2 w-fit gap-x-2">
                    <div className="group flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="size-3.5 shrink-0" />
                        <span>{branch.address ?? t("noAddress")}</span>
                        <CopyButton value={branch.address} className="opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Copy address" />
                    </div>
                    <div className="group flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Phone className="size-3.5 shrink-0" />
                        <span>{branch.phone ?? t("noPhone")}</span>
                        <CopyButton value={branch.phone} className="opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Copy phone" />
                    </div>
                    <div className="group flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Mail className="size-3.5 shrink-0" />
                        <span>{branch.email ?? t("noEmail")}</span>
                        <CopyButton value={branch.email} className="opacity-0 group-hover:opacity-100 transition-opacity" aria-label="Copy email" />
                    </div>
                    {hoursSummary && (
                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Clock className="size-3.5 shrink-0" />
                            <span>{hoursSummary}</span>
                        </div>
                    )}
                </div>
                <Suspense fallback={"Loading..."}>
                    <BranchTopProducts branchId={branch.id} subdomain={subdomain} limit={10} />
                </Suspense>
            </BaseCardContent>
        </BaseCard>
    );
}
