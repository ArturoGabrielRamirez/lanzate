import {
  Building2,
  Clock,
  CreditCard,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Truck,
  XCircle,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { EditBranchForm } from "@/features/stores/components/edit-branch-form";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import { getBranchStockSummaryService } from "@/features/stores/services/get-branch-stock-summary.service";
import type { BranchDetailsCardProps } from "@/features/stores/types/branch-detail.types";
import { branchOpenBadgeVariant } from "@/features/stores/utils/branch-status-display";
import {
  getTodaySchedule,
  isOpenNow,
  parseOpeningHours,
} from "@/features/stores/utils/opening-hours.utils";

export async function BranchDetailsCard({ branch, storeId, subheaderSlot }: BranchDetailsCardProps) {
  const isArchived = branch.deletedAt !== null;

  const [t, tDetail, stockSummary, paymentMethods] = await Promise.all([
    getTranslations("store.branches"),
    getTranslations("store.branches.detail"),
    getBranchStockSummaryService(branch.id),
    getBranchPaymentMethodsData(branch.id),
  ]);

  const hours = parseOpeningHours(branch.openingHours);
  const todaySchedule = getTodaySchedule(hours);
  const openNow = isOpenNow(todaySchedule);

  const channels: string[] = [];
  if (branch.supportsPickup) channels.push(tDetail("channelPickup"));
  if (branch.supportsDelivery) channels.push(tDetail("channelDelivery"));
  const channelsLabel = channels.length > 0 ? channels.join(" · ") : "—";

  const todayScheduleLabel = hours?.isOpen24Hours
    ? t("hours.open24Hours")
    : todaySchedule
      ? `${todaySchedule.openTime}–${todaySchedule.closeTime}`
      : t("hours.noSchedule");

  const editTooltip = t("editAria");

  /** Opens EditBranchForm directly on `step` — reused for every editable row below.
   * Archived branches can't be edited (getBranchForEditData excludes them), so
   * the trigger is omitted entirely rather than opening a form that will 404. */
  const editTrigger = (step: number) =>
    isArchived ? undefined : (
      <EditBranchForm
        branchId={branch.id}
        storeId={storeId}
        initialStep={step}
        trigger={
          <Button size="icon-xs" variant="ghost" aria-label={editTooltip}>
            <Pencil />
          </Button>
        }
      />
    );

  return (
    <DetailsCard
      className="h-full"
      icon={<Building2 className="size-4" />}
      title={tDetail("detailsCardTitle")}
      subheaderSlot={subheaderSlot}
      badge={
        <DetailsCardBadges>
          {isArchived ? (
            <Badge variant="outline" size="sm">
              {tDetail("archivedBadge")}
            </Badge>
          ) : (
            <Badge variant={branchOpenBadgeVariant(openNow)} size="sm">
              {openNow ? tDetail("openNow") : tDetail("closedNow")}
            </Badge>
          )}
          {branch.isMain && (
            <Badge variant="outline" size="sm">
              {tDetail("mainBranchBadge")}
            </Badge>
          )}
        </DetailsCardBadges>
      }
      entityTitle={branch.name}
      entitySubtitle={branch.address ?? t("noAddress")}
      metaLabel={tDetail("stockSummary.totalUnits")}
      metaValue={isArchived ? "—" : `${stockSummary.totalUnits} u.`}
    >
      {/* Contacto */}
      <DetailsSection title={tDetail("location.sectionTitle")} first>
        <DetailsItem
          icon={<MapPin className="size-3.5" />}
          iconVariant={branch.address ? "primary" : "muted"}
          label={tDetail("location.addressLabel")}
          value={branch.address ?? t("noAddress")}
          editTrigger={editTrigger(3)}
        />
        {branch.phone && (
          <DetailsItem
            icon={<Phone className="size-3.5" />}
            iconVariant="primary"
            label={tDetail("location.phoneLabel")}
            value={branch.phone}
            editTrigger={editTrigger(2)}
          />
        )}
        {branch.email && (
          <DetailsItem
            icon={<Mail className="size-3.5" />}
            iconVariant="primary"
            label={tDetail("location.emailLabel")}
            value={branch.email}
            editTrigger={editTrigger(2)}
          />
        )}
        {!branch.phone && !branch.email && (
          <DetailsItem
            icon={<Phone className="size-3.5" />}
            iconVariant="muted"
            label={tDetail("location.phoneLabel")}
            value={t("noPhone")}
            editTrigger={editTrigger(2)}
          />
        )}
      </DetailsSection>

      {/* Estado y canales */}
      <DetailsSection title={tDetail("channelsAndStatusTitle")}>
        <DetailsItem
          icon={<Clock className="size-3.5" />}
          iconVariant="primary"
          label={tDetail("location.todayScheduleLabel")}
          value={todayScheduleLabel}
          editTrigger={editTrigger(5)}
        />
        <DetailsItem
          icon={<LayoutGrid className="size-3.5" />}
          iconVariant="primary"
          label={tDetail("channelsLabel")}
          value={channelsLabel}
          editTrigger={editTrigger(4)}
        />
        {branch.supportsDelivery && branch.deliveryFlatRate != null && (
          <DetailsItem
            icon={<Truck className="size-3.5" />}
            iconVariant="primary"
            label={tDetail("deliveryLabel")}
            value={formatCurrency(Number(branch.deliveryFlatRate))}
            editTrigger={editTrigger(4)}
          />
        )}
      </DetailsSection>

      {/* Inventario */}
      <DetailsSection title={tDetail("stockSummary.sectionTitle")}>
        {isArchived ? (
          <Text size="caption" className="px-3 py-2">
            {tDetail("stockSummary.archivedPlaceholder")}
          </Text>
        ) : (
          <>
            <DetailsItem
              icon={<Layers className="size-3.5" />}
              iconVariant="primary"
              label={tDetail("stockSummary.distinctProducts")}
              value={`${stockSummary.distinctProducts}`}
              hideEditButton
            />
            <DetailsItem
              icon={<Package className="size-3.5" />}
              iconVariant={stockSummary.lowStockItems > 0 ? "primary" : "muted"}
              label={tDetail("stockSummary.lowStockItems")}
              value={`${stockSummary.lowStockItems}`}
              hideEditButton
            />
            <DetailsItem
              icon={<XCircle className="size-3.5" />}
              iconVariant={stockSummary.outOfStockItems > 0 ? "primary" : "muted"}
              label={tDetail("stockSummary.outOfStockItems")}
              value={`${stockSummary.outOfStockItems}`}
              hideEditButton
            />
          </>
        )}
      </DetailsSection>

      {/* Configuración */}
      <DetailsSection title={tDetail("configurationTitle")}>
        <DetailsItem
          icon={<CreditCard className="size-3.5" />}
          iconVariant={paymentMethods.length > 0 ? "primary" : "muted"}
          label={tDetail("paymentMethods.sectionTitle")}
          value={`${paymentMethods.length}`}
          editTrigger={editTrigger(6)}
        />
      </DetailsSection>
    </DetailsCard>
  );
}
