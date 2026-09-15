import { MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { BaseCardContent, BaseCardHeader } from "@/features/global/components/base-card";
import { DetailHeroCard } from "@/features/global/components/detail-hero-card";
import type { BranchHeroCardProps } from "@/features/stores/types/branch-detail.types";

export async function BranchHeroCard({ branchName, address }: BranchHeroCardProps) {
  const tDetail = await getTranslations("store.branches.detail");

  const trimmedAddress = address?.trim() ?? "";
  const hasAddress = trimmedAddress.length > 0;
  const mapSrc = hasAddress
    ? `https://maps.google.com/maps?q=${encodeURIComponent(trimmedAddress)}&output=embed`
    : null;

  return (
    <DetailHeroCard divided size="sm" className="group">
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            <MapPin className="size-4" />
          </span>
        }
        title={
          <span className="opacity-70 transition-opacity group-hover:opacity-100">
            {tDetail("location.sectionTitle")}
          </span>
        }
      />
      <BaseCardContent className="p-0">
        <div className="relative h-56 bg-muted/30">
          {mapSrc ? (
            <iframe
              title={tDetail("location.mapTitle", { branch: branchName })}
              src={mapSrc}
              className="h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <div className="relative h-full w-full bg-[size:32px_32px] bg-[linear-gradient(to_right,rgba(0,0,0,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,0,0,0.07)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.07)_1px,transparent_1px)]">
              <div className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/15 ring-8 ring-primary/10">
                <MapPin className="size-6 text-primary" />
              </div>
              <div className="absolute inset-x-4 bottom-4 rounded-md border border-border bg-background/90 p-3 text-sm text-muted-foreground shadow-sm backdrop-blur">
                {tDetail("location.noAddressOverlay")}
              </div>
            </div>
          )}
        </div>
      </BaseCardContent>
    </DetailHeroCard>
  );
}
