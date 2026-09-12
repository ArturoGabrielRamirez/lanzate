import {
  Building2,
  CreditCard,
  Layers,
  LayoutGrid,
  Mail,
  Package,
  Phone,
  Truck,
  XCircle,
} from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Badge } from "@/features/global/components/badge/badge";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import { getBranchStockSummaryService } from "@/features/stores/services/get-branch-stock-summary.service";
import type { BranchDetailsCardProps } from "@/features/stores/types/branch-detail.types";
import { branchOpenBadgeVariant } from "@/features/stores/utils/branch-status-display";
import {
  getTodaySchedule,
  isOpenNow,
  parseOpeningHours,
} from "@/features/stores/utils/opening-hours.utils";

export async function BranchDetailsCard({ branch, subheaderSlot }: BranchDetailsCardProps) {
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
  if (branch.supportsPickup) channels.push("Pickup");
  if (branch.supportsDelivery) channels.push("Delivery");
  const channelsLabel = channels.length > 0 ? channels.join(" · ") : "—";

  return (
    <DetailsCard
      className="h-full"
      icon={<Building2 className="size-4" />}
      title={tDetail("detailsCardTitle")}
      subheaderSlot={subheaderSlot}
      badge={
        <DetailsCardBadges>
          <Badge variant={branchOpenBadgeVariant(openNow)} size="sm">
            {openNow ? tDetail("openNow") : tDetail("closedNow")}
          </Badge>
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
      metaValue={`${stockSummary.totalUnits} u.`}
    >
      {/* Contacto */}
      <DetailsSection title={tDetail("location.sectionTitle")} first>
        {branch.phone && (
          <DetailsItem
            icon={<Phone className="size-3.5" />}
            iconVariant="primary"
            label={tDetail("location.phoneLabel")}
            value={branch.phone}
            className="dark:bg-primary/10"
          />
        )}
        {branch.email && (
          <DetailsItem
            icon={<Mail className="size-3.5" />}
            iconVariant="primary"
            label={tDetail("location.emailLabel")}
            value={branch.email}
            className="dark:bg-primary/10"
          />
        )}
        {!branch.phone && !branch.email && (
          <DetailsItem
            icon={<Phone className="size-3.5" />}
            iconVariant="muted"
            label={tDetail("location.phoneLabel")}
            value={t("noPhone")}
            className="dark:bg-primary/10"
          />
        )}
      </DetailsSection>

      {/* Estado y canales */}
      <DetailsSection title="Estado y canales">
        <DetailsItem
          icon={<LayoutGrid className="size-3.5" />}
          iconVariant="primary"
          label="Canales"
          value={channelsLabel}
          className="dark:bg-primary/10"
        />
        {branch.supportsDelivery && branch.deliveryFlatRate != null && (
          <DetailsItem
            icon={<Truck className="size-3.5" />}
            iconVariant="primary"
            label="Delivery"
            value={formatCurrency(Number(branch.deliveryFlatRate))}
            className="dark:bg-primary/10"
          />
        )}
      </DetailsSection>

      {/* Inventario */}
      <DetailsSection title={tDetail("stockSummary.sectionTitle")}>
        <DetailsItem
          icon={<Layers className="size-3.5" />}
          iconVariant="primary"
          label={tDetail("stockSummary.distinctProducts")}
          value={`${stockSummary.distinctProducts}`}
          className="dark:bg-primary/10"
        />
        <DetailsItem
          icon={<Package className="size-3.5" />}
          iconVariant={stockSummary.lowStockItems > 0 ? "primary" : "muted"}
          label={tDetail("stockSummary.lowStockItems")}
          value={`${stockSummary.lowStockItems}`}
          className="dark:bg-primary/10"
        />
        <DetailsItem
          icon={<XCircle className="size-3.5" />}
          iconVariant={stockSummary.outOfStockItems > 0 ? "primary" : "muted"}
          label={tDetail("stockSummary.outOfStockItems")}
          value={`${stockSummary.outOfStockItems}`}
          className="dark:bg-primary/10"
        />
      </DetailsSection>

      {/* Configuración */}
      <DetailsSection title="Configuración">
        <DetailsItem
          icon={<CreditCard className="size-3.5" />}
          iconVariant={paymentMethods.length > 0 ? "primary" : "muted"}
          label={tDetail("paymentMethods.sectionTitle")}
          value={`${paymentMethods.length}`}
          className="dark:bg-primary/10"
        />
      </DetailsSection>
    </DetailsCard>
  );
}
