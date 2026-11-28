import { Layers, Package, Pencil, XCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { getCanManageEmployeesService } from "@/features/employees/services/get-can-manage-employees.service";
import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { DetailsCard } from "@/features/global/components/details-card/details-card";
import { DetailsCardBadges } from "@/features/global/components/details-card/details-card-badges";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { IndustrialDataTable } from "@/features/global/components/industrial-table";
import { Text } from "@/features/global/components/typography/text/text";
import { formatCurrency } from "@/features/global/utils/format-currency";
import { INVENTORY_STATUS_MESSAGES } from "@/features/products/constants";
import { BranchEmployeesItem } from "@/features/stores/components/branch-employees-item";
import { EditBranchForm } from "@/features/stores/components/edit-branch-form";
import { BRANCH_INVENTORY_TABLE_MAX_PRODUCTS, BRANCH_INVENTORY_BADGE_VARIANT } from "@/features/stores/constants";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import { getBranchStockSummaryService } from "@/features/stores/services/get-branch-stock-summary.service";
import { getBranchTopProductsService } from "@/features/stores/services/get-branch-top-products.service";
import type { BranchDetailsCardProps } from "@/features/stores/types/branch-detail.types";
import { branchOpenBadgeVariant } from "@/features/stores/utils/branch-status-display";
import { buildBranchInventory } from "@/features/stores/utils/build-branch-inventory";
import {
  getTodaySchedule,
  isOpenNow,
  parseOpeningHours,
} from "@/features/stores/utils/opening-hours.utils";

export async function BranchDetailsCard({ branch, storeId, subdomain, subheaderSlot }: BranchDetailsCardProps) {
  const isArchived = branch.deletedAt !== null;

  const [t, tDetail, tRoot, stockSummary, paymentMethods, topProducts, canManageEmployees] = await Promise.all([
    getTranslations("store.branches"),
    getTranslations("store.branches.detail"),
    getTranslations(),
    getBranchStockSummaryService(branch.id),
    getBranchPaymentMethodsData(branch.id),
    isArchived
      ? Promise.resolve([])
      : getBranchTopProductsService({ branchId: branch.id, limit: BRANCH_INVENTORY_TABLE_MAX_PRODUCTS }),
    getCanManageEmployeesService(subdomain),
  ]);

  // Up to a few products it lists them; with more it summarizes (so a big branch never prints hundreds of rows)
  const inventory = isArchived
    ? null
    : buildBranchInventory(stockSummary, topProducts, (key, values) => t(key as Parameters<typeof t>[0], values));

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
      title={tDetail("detailsCardTitle")}
      subheaderSlot={subheaderSlot}
      tiles={
        isArchived
          ? undefined
          : [
              { label: tDetail("stockSummary.distinctProducts"), value: stockSummary.distinctProducts, icon: <Layers className="size-3.5" /> },
              { label: tDetail("stockSummary.lowStockItems"), value: stockSummary.lowStockItems, icon: <Package className="size-3.5" />, highlight: stockSummary.lowStockItems > 0 },
              { label: tDetail("stockSummary.outOfStockItems"), value: stockSummary.outOfStockItems, icon: <XCircle className="size-3.5" />, highlight: stockSummary.outOfStockItems > 0 },
            ]
      }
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
    >
      {/* Contacto */}
      <DetailsSection title={tDetail("location.sectionTitle")} first>
        <DetailsItem
          muted={!(branch.address)}
          label={tDetail("location.addressLabel")}
          value={branch.address ?? t("noAddress")}
          editTrigger={editTrigger(3)}
        />
        {branch.phone && (
          <DetailsItem
            label={tDetail("location.phoneLabel")}
            value={branch.phone}
            editTrigger={editTrigger(2)}
          />
        )}
        {branch.email && (
          <DetailsItem
            label={tDetail("location.emailLabel")}
            value={branch.email}
            editTrigger={editTrigger(2)}
          />
        )}
        {!branch.phone && !branch.email && (
          <DetailsItem
            muted
            label={tDetail("location.phoneLabel")}
            value={t("noPhone")}
            editTrigger={editTrigger(2)}
          />
        )}
      </DetailsSection>

      {/* Estado y canales */}
      <DetailsSection title={tDetail("channelsAndStatusTitle")}>
        <DetailsItem
          label={tDetail("location.todayScheduleLabel")}
          value={todayScheduleLabel}
          editTrigger={editTrigger(5)}
        />
        <DetailsItem
          label={tDetail("channelsLabel")}
          value={channelsLabel}
          editTrigger={editTrigger(4)}
        />
        {branch.supportsDelivery && branch.deliveryFlatRate != null && (
          <DetailsItem
            label={tDetail("deliveryLabel")}
            value={formatCurrency(Number(branch.deliveryFlatRate))}
            editTrigger={editTrigger(4)}
          />
        )}
      </DetailsSection>

      {/* Stock: the products of a small branch, or a summary of a big one (the figures are also the tiles above) */}
      {inventory?.mode === "table" && (
        <DetailsSection title={tDetail("stockSummary.sectionTitle")}>
          <IndustrialDataTable
            rows={inventory.rows}
            getRowKey={(row) => row.productId}
            emptyMessage={tDetail("inventory.empty")}
            columns={[
              { id: "product", header: tDetail("inventory.columnProduct"), accessor: (row) => row.name },
              {
                id: "status",
                header: tDetail("inventory.columnStatus"),
                accessor: (row) => row.status,
                align: "left",
                cell: (_value, row) => (
                  <Badge size="sm" variant={BRANCH_INVENTORY_BADGE_VARIANT[row.status]}>
                    {tRoot(INVENTORY_STATUS_MESSAGES[row.status])}
                  </Badge>
                ),
              },
              { id: "stock", header: tDetail("inventory.columnStock"), accessor: (row) => `${row.units} u.` },
            ]}
          />
        </DetailsSection>
      )}
      {inventory?.mode === "summary" && (
        <DetailsSection title={tDetail("stockSummary.sectionTitle")}>
          {inventory.items.map((item) => (
            <DetailsItem key={item.key} label={item.label} value={item.value} muted={item.muted} hideEditButton />
          ))}
        </DetailsSection>
      )}

      {/* Inventario: the figures are the tiles above; an archived branch says why it has none */}
      {isArchived && (
        <DetailsSection title={tDetail("stockSummary.sectionTitle")}>
          <Text size="caption" className="px-3 py-2">
            {tDetail("stockSummary.archivedPlaceholder")}
          </Text>
        </DetailsSection>
      )}

      {/* Configuración */}
      <DetailsSection title={tDetail("configurationTitle")}>
        <DetailsItem
          muted={!(paymentMethods.length > 0)}
          label={tDetail("paymentMethods.sectionTitle")}
          value={`${paymentMethods.length}`}
          editTrigger={editTrigger(6)}
        />
        {/* Employees are of the whole store, not of the branch: the row says so and the pencil leads to where they are managed */}
        <BranchEmployeesItem
          subdomain={subdomain}
          canManage={canManageEmployees}
          label={tDetail("employees.sectionTitle")}
          value={tDetail("employees.scope")}
          tooltip={tDetail("employees.viewEmployees")}
        />
      </DetailsSection>
    </DetailsCard>
  );
}
