import { Building2, CreditCard, LayoutGrid, Mail, MapPin, Phone, Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BaseCardContent } from "@/features/global/components/base-card";
import { CopyButton } from "@/features/global/components/button/copy-button";
import { DetailHeroCard, DetailItem } from "@/features/global/components/detail-hero-card";
import { Text } from "@/features/global/components/typography/text/text";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import { OpeningHoursDisplay } from "@/features/stores/components/opening-hours-display";
import type { BranchLocationCardProps } from "@/features/stores/types/branch-detail.types";
import { parseOpeningHours } from "@/features/stores/utils/opening-hours.utils";

export async function BranchLocationCard({
  branch,
  subdomain: _subdomain,
}: BranchLocationCardProps) {
  const t = await getTranslations("store.branches");
  const tDetail = await getTranslations("store.branches.detail");

  const [paymentMethods] = await Promise.all([
    getBranchPaymentMethodsData(branch.id),
  ]);
  const paymentMethodCount = paymentMethods.length;

  const channels: string[] = [];
  if (branch.supportsPickup) channels.push("Pickup");
  if (branch.supportsDelivery) channels.push("Delivery");
  const channelsLabel = channels.length > 0 ? channels.join(" · ") : "—";

  const address = branch.address?.trim() ?? "";
  const hasAddress = address.length > 0;
  const mapSrc = hasAddress
    ? `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`
    : null;
  const hours = parseOpeningHours(branch.openingHours);

  return (
    <DetailHeroCard className="h-full overflow-hidden">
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
        <div className="flex flex-col gap-4 p-3">
          {/* Branch info section */}
          <div className="flex flex-col gap-1.5">
            <Text size="xs" className="font-semibold text-foreground">
              Branch info
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
                icon={<Building2 className="size-3.5" />}
                label="Name"
                suffix={
                  <Text size="xs" className="font-semibold truncate max-w-40 text-right">
                    {branch.name}
                  </Text>
                }
              />
              <DetailItem
                icon={<Star className="size-3.5" />}
                label="Type"
                suffix={
                  <Text size="xs" className="font-semibold">
                    {branch.isMain ? "Principal" : "Secundaria"}
                  </Text>
                }
              />
              <DetailItem
                icon={<LayoutGrid className="size-3.5" />}
                label="Channels"
                suffix={
                  <Text size="xs" className="font-semibold">
                    {channelsLabel}
                  </Text>
                }
              />
              <DetailItem
                icon={<CreditCard className="size-3.5" />}
                label="Payment methods"
                suffix={
                  <Text size="xs" className="font-semibold font-mono">
                    {paymentMethodCount}
                  </Text>
                }
              />
            </div>
          </div>

          {/* Location / contact section */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
            <Text size="xs" className="font-semibold text-foreground">
              {tDetail("location.sectionTitle")}
            </Text>
            <div className="flex flex-col gap-1">
              <DetailItem
                icon={<MapPin className="size-3.5" />}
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
              <DetailItem
                icon={<Phone className="size-3.5" />}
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
              <DetailItem
                icon={<Mail className="size-3.5" />}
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
            </div>
          </div>

          {/* Opening hours section */}
          {hours && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-dashed">
              <Text size="xs" className="font-semibold text-foreground">
                {tDetail("openingHours")}
              </Text>
              <Suspense fallback={null}>
                <OpeningHoursDisplay openingHours={hours} />
              </Suspense>
            </div>
          )}
        </div>
      </BaseCardContent>
    </DetailHeroCard>
  );
}
