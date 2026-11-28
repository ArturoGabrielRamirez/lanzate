import { Wallet } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { isCashRegistersAvailable } from "@/features/cash-registers/utils/is-cash-registers-available";
import { Button } from "@/features/global/components/button/button";
import { DetailHeroCard } from "@/features/global/components/detail-hero-card";
import { DetailsItem } from "@/features/global/components/details-card/details-item";
import { DetailsSection } from "@/features/global/components/details-card/details-section";
import { getBranchCashSummaryService } from "@/features/stores/services/get-branch-cash-summary.service";
import type { BranchCashCardProps } from "@/features/stores/types/branch-detail.types";
import { buildBranchCashView } from "@/features/stores/utils/build-branch-cash-view";
import { Link } from "@/i18n/navigation";

/**
 * The cash card of the branch detail: does the store work with cash registers, how many does this
 * branch have, and its last shifts ("sin turnos" if none). Outside the release flag the card is not
 * drawn; the shifts are only for who supervises cash registers.
 */
export async function BranchCashCard({ branchId, storeId, subdomain, canSeeShifts }: BranchCashCardProps) {
  if (!isCashRegistersAvailable(storeId)) return null;

  const [t, summary] = await Promise.all([
    getTranslations("store.branches"),
    getBranchCashSummaryService(branchId, storeId, canSeeShifts),
  ]);
  const { stateRows, shiftRows } = buildBranchCashView(summary, canSeeShifts, (key, values) =>
    t(key as Parameters<typeof t>[0], values),
  );
  const hasShifts = shiftRows.length > 0 && shiftRows[0].key !== "none";

  return (
    <DetailHeroCard
      title={t("detail.cash.sectionTitle")}
      padded={false}
      footer={
        canSeeShifts ? (
          <Button size="sm" variant="outline" startIcon={<Wallet className="size-3.5" />} asChild>
            <Link href={`/stores/${subdomain}/operations/cash-shifts`}>{t("detail.cash.viewShifts")}</Link>
          </Button>
        ) : undefined
      }
    >
      <DetailsSection title={t("detail.cash.stateTitle")} first>
        {stateRows.map((row) => (
          <DetailsItem key={row.key} label={row.label} value={row.value} muted={row.muted} hideEditButton />
        ))}
        {!hasShifts &&
          shiftRows.map((row) => (
            <DetailsItem key={row.key} label={row.label} value={row.value} muted={row.muted} hideEditButton />
          ))}
      </DetailsSection>
      {hasShifts && (
        <DetailsSection title={t("detail.cash.shiftsTitle")}>
          {shiftRows.map((row) => (
            <DetailsItem key={row.key} label={row.label} value={row.value} muted={row.muted} hideEditButton />
          ))}
        </DetailsSection>
      )}
    </DetailHeroCard>
  );
}
