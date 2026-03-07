"use client";

import { Package } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import type { CreateBranchInventory } from "@/features/stores/types/create-branch-form.types";

/**
 * InventoryStep - Step 4 of branch creation
 */
export function InventoryStep() {
    const t = useTranslations("store.create.branch.steps.inventory");
    const { values, setValues, setStepValid } = useCreateBranchContext();
    const { inventory } = values;

    const methods = useForm<CreateBranchInventory>({
        defaultValues: inventory,
    });

    const { control } = methods;

    // Sync form values and validation to context - Always valid (placeholder step)
    useFormStepSync(
        control,
        true, // Always valid for now as it's a placeholder
        4,
        (data) => setValues({ inventory: data }),
        setStepValid
    );

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold">{t("title")}</h2>
                    <p className="text-sm text-muted-foreground">
                        {t("description")}
                    </p>
                </div>

                <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg bg-muted/30">
                    <Package className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                    <div className="text-center space-y-2">
                        <p className="text-sm font-medium">{t("stockTitle")}</p>
                        <p className="text-x text-muted-foreground max-w-xs mx-auto">
                            {t("stockDescription")}
                        </p>
                    </div>
                </div>
            </div>
        </FormProvider>
    );
}
