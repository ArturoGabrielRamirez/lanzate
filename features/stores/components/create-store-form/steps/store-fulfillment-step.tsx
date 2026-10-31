"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { Text } from "@/features/global/components/typography/text/text";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { Input } from "@/features/shadcn/components/ui/input";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { branchFulfillmentSchema } from "@/features/stores/schemas/branch.schema";
import type { BranchFulfillmentInput } from "@/features/stores/schemas/branch.schema";

/**
 * StoreFulfillmentStep - Step 4 of store creation
 *
 * Configures delivery and pickup support for the initial main branch.
 * Reuses the same fulfillment schema/UI as the branch wizard's InventoryStep.
 */
export function StoreFulfillmentStep() {
    const t = useTranslations("store.create.form.fulfillment");
    const { values, setValues, setStepValid } = useCreateStoreContext();

    const methods = useForm<BranchFulfillmentInput>({
        resolver: yupResolver(branchFulfillmentSchema),
        defaultValues: values.fulfillment,
        mode: "onChange",
    });

    const { watch, setValue, control, formState: { isValid } } = methods;

    useFormStepSync(
        control,
        isValid,
        4,
        (data) => setValues({ fulfillment: data }),
        setStepValid
    );

    const supportsDelivery = watch("supportsDelivery");
    const supportsPickup = watch("supportsPickup");
    const deliveryFlatRate = watch("deliveryFlatRate");
    const deliveryFreeAbove = watch("deliveryFreeAbove");

    const toggles = [
        {
            key: "supportsDelivery",
            label: t("delivery.label"),
            description: t("delivery.description"),
            checked: supportsDelivery ?? true,
            // The last option on can't be turned off — a branch always takes orders somehow (M25)
            locked: (supportsDelivery ?? true) && supportsPickup === false,
            onChange: (val: boolean) => setValue("supportsDelivery", val, { shouldValidate: true }),
        },
        {
            key: "supportsPickup",
            label: t("pickup.label"),
            description: t("pickup.description"),
            checked: supportsPickup ?? true,
            locked: (supportsPickup ?? true) && supportsDelivery === false,
            onChange: (val: boolean) => setValue("supportsPickup", val, { shouldValidate: true }),
        },
    ];

    return (
        <FormProvider {...methods}>
            <div className="space-y-4">
                {toggles.map((toggle, i) => (
                    <div key={toggle.key}>
                        {i > 0 && <div className="border-t" />}
                        <div className="flex items-center justify-between gap-4 py-2">
                            <div className="space-y-0.5">
                                <Text size="sm" className="font-medium">{toggle.label}</Text>
                                <Text size="xs" className="text-muted-foreground">{toggle.description}</Text>
                            </div>
                            <Switch
                                checked={toggle.checked}
                                disabled={toggle.locked}
                                onCheckedChange={toggle.onChange}
                            />
                        </div>
                    </div>
                ))}

                {toggles.some((toggle) => toggle.locked) && (
                    <Text size="xs" className="text-muted-foreground">{t("atLeastOne")}</Text>
                )}

                {supportsDelivery && (
                    <>
                        <div className="border-t pt-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="space-y-0.5">
                                    <Text size="sm" className="font-medium">{t("deliveryRate.label")}</Text>
                                    <Text size="xs" className="text-muted-foreground">{t("deliveryRate.description")}</Text>
                                </div>
                                <Input
                                    type="number"
                                    min={0}
                                    step={0.01}
                                    className="w-28 text-right"
                                    value={deliveryFlatRate ?? ""}
                                    onChange={(e) =>
                                        setValue(
                                            "deliveryFlatRate",
                                            e.target.value === "" ? null : parseFloat(e.target.value),
                                            { shouldValidate: true }
                                        )
                                    }
                                    placeholder="—"
                                />
                            </div>
                        </div>

                        <div className="border-t pt-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="space-y-0.5">
                                    <Text size="sm" className="font-medium">{t("deliveryFreeAbove.label")}</Text>
                                    <Text size="xs" className="text-muted-foreground">{t("deliveryFreeAbove.description")}</Text>
                                </div>
                                <Input
                                    type="number"
                                    min={0}
                                    step={0.01}
                                    className="w-28 text-right"
                                    value={deliveryFreeAbove ?? ""}
                                    onChange={(e) =>
                                        setValue(
                                            "deliveryFreeAbove",
                                            e.target.value === "" ? null : parseFloat(e.target.value),
                                            { shouldValidate: true }
                                        )
                                    }
                                    placeholder="—"
                                    data-testid="delivery-free-above-input"
                                />
                            </div>
                        </div>
                    </>
                )}
            </div>
        </FormProvider>
    );
}
