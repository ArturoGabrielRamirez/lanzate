import { Clock, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { OpeningHoursDisplay } from "@/features/stores/components/opening-hours-display";
import type { BranchOpeningHoursCardProps } from "@/features/stores/types/branch-detail.types";
import { parseOpeningHours } from "@/features/stores/utils/opening-hours.utils";

export async function BranchOpeningHoursCard({
  openingHours,
}: BranchOpeningHoursCardProps) {
  const tDetail = await getTranslations("store.branches.detail");

  const hours = parseOpeningHours(openingHours);

  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="none"
      grainy
      divided
      className=""
    >
      <BaseCardHeader
        icon={<Clock className="size-4" />}
        title={tDetail("openingHours")}
      />
      <BaseCardContent className="flex flex-col gap-2 grow">
        {hours ? (
          <Suspense fallback={null}>
            <OpeningHoursDisplay openingHours={hours} />
          </Suspense>
        ) : (
          <span className="text-sm text-muted-foreground">
            {tDetail("noHours")}
          </span>
        )}
      </BaseCardContent>
      <BaseCardFooter align="end">
        <Button size="sm" startIcon={<Plus className="size-3.5" />} disabled>
          {tDetail("addSchedule")}
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
