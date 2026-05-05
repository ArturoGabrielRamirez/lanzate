import {
  Clock,
  CreditCard,
  ExternalLink,
  File,
  Home,
  Layers,
  LayoutGrid,
  Package,
  Users,
} from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { MetaItem } from "@/features/global/components/meta-item";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { BranchDeleteButton } from "@/features/stores/components/branch-delete-button";
import { BranchEditTrigger } from "@/features/stores/components/branch-edit-trigger";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import { getStoreBranchesData } from "@/features/stores/data/get-store-branches.data";
import { getBranchStockSummaryService } from "@/features/stores/services/get-branch-stock-summary.service";
import type { BranchLocationCardProps } from "@/features/stores/types/branch-detail.types";
import {
  getTodaySchedule,
  isOpenNow,
  parseOpeningHours,
} from "@/features/stores/utils/opening-hours.utils";

export async function BranchDatashetCard({
  branch,
  subdomain,
}: BranchLocationCardProps) {
  const t = await getTranslations("store.branches.detail");

  const [allBranches, stockSummary, paymentMethods] = await Promise.all([
    getStoreBranchesData(branch.storeId),
    getBranchStockSummaryService(branch.id),
    getBranchPaymentMethodsData(branch.id),
  ]);
  const isLastBranch = allBranches.length <= 1;
  const otherBranches = allBranches
    .filter((b) => b.id !== branch.id)
    .map((b) => ({ id: b.id, name: b.name }));

  const hours = parseOpeningHours(branch.openingHours);
  const todaySchedule = getTodaySchedule(hours);
  const openNow = isOpenNow(todaySchedule);

  const channels: string[] = [];
  if (branch.supportsPickup) channels.push("Pickup");
  if (branch.supportsDelivery) channels.push("Delivery");
  const channelsLabel = channels.length > 0 ? channels.join(" · ") : "—";

  const statusLabel = openNow
    ? todaySchedule
      ? `Abierta · hasta ${todaySchedule.closeTime}`
      : "Abierta"
    : todaySchedule
      ? `Cerrada · abre ${todaySchedule.openTime}`
      : "Cerrada";

  const subtitleParts: string[] = [
    branch.isMain ? "Sucursal principal" : "Sucursal",
  ];
  if (channels.length > 0) subtitleParts.push(channelsLabel);
  const subtitle = subtitleParts.join(" · ");

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<File className="size-4" />}
        title="Datasheet"
        action={
          <Badge variant="outline" size="sm">
            {branch.isMain ? "Principal" : "Secundaria"}
          </Badge>
        }
      />

      <BaseCardContent className="flex flex-col gap-4 pb-5">
        {/* Branch name + subtitle */}
        <div className="flex flex-col gap-0.5 min-w-0">
          <Title size="sm">{branch.name}</Title>
          <Text size="xs" className="text-muted-foreground">
            {subtitle}
          </Text>
        </div>

        {/* Status badges */}
        <div className="flex flex-col gap-1.5">
          <Text size="2xs" className="text-muted-foreground">
            Estado
          </Text>
          <div className="flex flex-wrap gap-1.5">
            {openNow ? (
              <Badge variant="success" size="sm">
                Abierta ahora
              </Badge>
            ) : (
              <Badge variant="outline" size="sm">
                Cerrada
              </Badge>
            )}
            {branch.isMain && (
              <Badge variant="outline" size="sm">
                Principal
              </Badge>
            )}
          </div>
        </div>

        {/* 2×2 MetaItem grid */}
        <div className="flex flex-col divide-y divide-border border rounded-md">
          <div className="flex">
            <MetaItem
              keyLabel="Estado"
              value={statusLabel}
              icon={<Clock className="h-3.5 w-3.5" />}
              iconVariant={openNow ? "primary" : "muted"}
              showCheck={openNow}
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel="Canales"
              value={channelsLabel}
              icon={<LayoutGrid className="h-3.5 w-3.5" />}
              iconVariant="primary"
            />
          </div>
          {branch.address && (
            <div className="flex">
              <MetaItem
                keyLabel="Dirección"
                value={branch.address}
                icon={<Home className="h-3.5 w-3.5" />}
                iconVariant="primary"
              />
            </div>
          )}
          <div className="flex">
            <MetaItem
              keyLabel="Stock total"
              value={`${stockSummary.totalUnits} u.`}
              icon={<Package className="h-3.5 w-3.5" />}
              iconVariant="primary"
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel="Productos"
              value={`${stockSummary.distinctProducts}`}
              icon={<Layers className="h-3.5 w-3.5" />}
              iconVariant="primary"
            />
          </div>
          <div className="flex">
            <MetaItem
              keyLabel="Empleados"
              value="0"
              icon={<Users className="h-3.5 w-3.5" />}
              iconVariant="muted"
            />
            <div className="w-px self-stretch bg-border shrink-0" />
            <MetaItem
              keyLabel="Medios de pago"
              value={`${paymentMethods.length}`}
              icon={<CreditCard className="h-3.5 w-3.5" />}
              iconVariant={paymentMethods.length > 0 ? "primary" : "muted"}
            />
          </div>
        </div>
      </BaseCardContent>

      <BaseCardFooter align="end">
        <div className="flex gap-2 w-full">
          <BranchEditTrigger branchId={branch.id} storeId={branch.storeId} />
          <Button
            variant="outline"
            size="sm"
            startIcon={<ExternalLink className="size-3.5" />}
            asChild
          >
            <Link href={`/stores/${subdomain}`}>{t("goToStore")}</Link>
          </Button>
          <div className="flex-1" />
          <BranchDeleteButton
            branchId={branch.id}
            storeId={branch.storeId}
            subdomain={subdomain}
            isMain={branch.isMain}
            isLastBranch={isLastBranch}
            otherBranches={otherBranches}
          />
        </div>
      </BaseCardFooter>
    </BaseCard>
  );
}
