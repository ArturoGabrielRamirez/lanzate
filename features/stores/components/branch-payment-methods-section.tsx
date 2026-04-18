import { CreditCard } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
    BaseCard,
    BaseCardContent,
    BaseCardHeader,
} from "@/features/global/components/base-card";
import { Button } from "@/features/global/components/button/button";
import { Text } from "@/features/global/components/typography/text/text";
import { EditBranchPaymentMethodsDialog } from "@/features/stores/components/edit-branch-payment-methods-dialog";
import { PaymentMethodBadge } from "@/features/stores/components/payment-method-badge";
import { getBranchPaymentMethodsData } from "@/features/stores/data/get-branch-payment-methods.data";
import type { BranchPaymentMethodsSectionProps } from "@/features/stores/types/branch-payment-methods.types";

export async function BranchPaymentMethodsSection({ branchId, storeId }: BranchPaymentMethodsSectionProps) {
    const [methods, t, tMethods] = await Promise.all([
        getBranchPaymentMethodsData(branchId),
        getTranslations("store.branches.detail.paymentMethods"),
        getTranslations("store.create.branch.steps.paymentMethods"),
    ]);

    const trigger = <Button variant="outline" size="sm">{t("configureCta")}</Button>;

    return (
        <BaseCard variant="default" rounded="md" grainy>
            <BaseCardHeader
                title={t("sectionTitle")}
                action={
                    <EditBranchPaymentMethodsDialog
                        branchId={branchId}
                        storeId={storeId}
                        trigger={trigger}
                    />
                }
                icon={
                    <span className="rounded-full p-1.5 md:p-2 block bg-primary/30">
                        <CreditCard className="size-4 md:size-5 text-primary" />
                    </span>
                }
            />

            <BaseCardContent className="pt-0">
                {methods.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-4 text-center">
                        <Text size="sm" className="text-muted-foreground">
                            {t("emptyState")}
                        </Text>
                        <EditBranchPaymentMethodsDialog
                            branchId={branchId}
                            storeId={storeId}
                            trigger={<Button size="sm">{t("configureCta")}</Button>}
                        />
                    </div>
                ) : (
                    <div className="flex flex-wrap gap-2">
                        {methods.map((method) => (
                            <PaymentMethodBadge key={method.id} method={method} tMethods={tMethods} />
                        ))}
                    </div>
                )}
            </BaseCardContent>
        </BaseCard>
    );
}
