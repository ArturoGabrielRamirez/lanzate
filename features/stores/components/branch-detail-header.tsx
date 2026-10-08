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
import { OpeningHoursDisplay } from "@/features/stores/components/opening-hours-display";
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

    return (
        <BaseCard variant="default" rounded="md" grainy>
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
                        <CopyButton value={branch.address} className="opacity-0 group-hover:opacity-100 transition-opacity" aria-label={tDetail("location.copyAddress")} />
                    </div>
                    <div className="group flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Phone className="size-3.5 shrink-0" />
                        <span>{branch.phone ?? t("noPhone")}</span>
                        <CopyButton value={branch.phone} className="opacity-0 group-hover:opacity-100 transition-opacity" aria-label={tDetail("location.copyPhone")} />
                    </div>
                    <div className="group flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Mail className="size-3.5 shrink-0" />
                        <span>{branch.email ?? t("noEmail")}</span>
                        <CopyButton value={branch.email} className="opacity-0 group-hover:opacity-100 transition-opacity" aria-label={tDetail("location.copyEmail")} />
                    </div>
                </div>

                {hours && (
                    <div className="flex items-start gap-1.5">
                        <Clock className="size-3.5 shrink-0 mt-0.5 text-muted-foreground" />
                        <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-medium text-muted-foreground">{tDetail("openingHours")}</span>
                            <Suspense fallback={null}>
                                <OpeningHoursDisplay openingHours={hours} />
                            </Suspense>
                        </div>
                    </div>
                )}
                <Suspense fallback={null}>
                    <BranchTopProducts branchId={branch.id} subdomain={subdomain} limit={10} />
                </Suspense>
            </BaseCardContent>
        </BaseCard>
    );
}
