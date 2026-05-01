import { ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BaseCard, BaseCardContent } from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { CopyButton } from "@/features/global/components/button/copy-button";
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import { BranchEditTrigger } from "@/features/stores/components/branch-edit-trigger";
import { OpeningHoursDisplay } from "@/features/stores/components/opening-hours-display";
import type { BranchLocationCardProps } from "@/features/stores/types/branch-detail.types";
import { parseOpeningHours } from "@/features/stores/utils/opening-hours.utils";

export async function BranchLocationCard({
  branch,
  subdomain,
}: BranchLocationCardProps) {
  const t = await getTranslations("store.branches");
  const tDetail = await getTranslations("store.branches.detail");
  const address = branch.address?.trim() ?? "";
  const hasAddress = address.length > 0;
  const mapSrc = hasAddress
    ? `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`
    : null;
  const hours = parseOpeningHours(branch.openingHours);

  return (
    <BaseCard rounded="md" padding="none" grainy className="overflow-hidden">
      <BaseCardContent className="flex flex-col gap-3 p-0">
        {/* Map */}
        <div className="relative h-64 bg-muted/30 md:h-80">
          {mapSrc ? (
            <iframe
              title={tDetail("location.mapTitle", { branch: branch.name })}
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

        {/* Meta list */}
        <div className="flex flex-col gap-1 p-3">
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            className="pr-2"
            variant="ghost"
            icon={<MapPin className="size-3.5" />}
            iconVariant="muted"
            label={tDetail("location.addressLabel")}
            suffix={
              hasAddress ? (
                <span className="flex items-center gap-1">
                  <span className="max-w-48 truncate font-mono text-xs font-medium">
                    {address}
                  </span>
                  <CopyButton
                    value={address}
                    aria-label={tDetail("location.copyAddress")}
                  />
                </span>
              ) : (
                <span className="text-xs italic text-muted-foreground/60">
                  {t("noAddress")}
                </span>
              )
            }
          />
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            className="pr-2"
            variant="ghost"
            icon={<Phone className="size-3.5" />}
            iconVariant="muted"
            label={tDetail("location.phoneLabel")}
            suffix={
              branch.phone ? (
                <span className="flex items-center gap-1">
                  <span className="font-mono text-xs font-medium">
                    {branch.phone}
                  </span>
                  <CopyButton
                    value={branch.phone}
                    aria-label={tDetail("location.copyPhone")}
                  />
                </span>
              ) : (
                <span className="text-xs italic text-muted-foreground/60">
                  {t("noPhone")}
                </span>
              )
            }
          />
          <Item
            layout="horizontal"
            size="sm"
            padding="none"
            rounded="md"
            className="pr-2"
            variant="ghost"
            icon={<Mail className="size-3.5" />}
            iconVariant="muted"
            label={tDetail("location.emailLabel")}
            suffix={
              branch.email ? (
                <span className="flex items-center gap-1">
                  <span className="font-mono text-xs font-medium">
                    {branch.email}
                  </span>
                  <CopyButton
                    value={branch.email}
                    aria-label={tDetail("location.copyEmail")}
                  />
                </span>
              ) : (
                <span className="text-xs italic text-muted-foreground/60">
                  {t("noEmail")}
                </span>
              )
            }
          />

          {hours && (
            <div className="mt-1 rounded-md border border-border bg-background/40 p-3">
              <Text size="xs" className="mb-2 text-muted-foreground">
                {tDetail("openingHours")}
              </Text>
              <Suspense fallback={null}>
                <OpeningHoursDisplay openingHours={hours} />
              </Suspense>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <BranchEditTrigger branchId={branch.id} storeId={branch.storeId} />
            <Button variant="outline" size="sm" startIcon={<ExternalLink className="size-3.5" />} asChild>
              <Link href={`/stores/${subdomain}`}>
                {tDetail("goToStore")}
              </Link>
            </Button>
          </div>
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
