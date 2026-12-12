"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { NumberField, SwitchField } from '@/features/global/components/form';
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { StoreStepHint } from "@/features/stores/components/create-store-form/store-step-hint";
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
    const tFields = useTranslations("store.create.form.fields");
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
                <StoreStepHint stepKey="fulfillment" />
                <Text size="xs">{tFields("branchSetupHint")}</Text>
                {toggles.some((toggle) => toggle.locked) && (
                    <Item
                        layout="horizontal"
                        size="sm"
                        padding="sm"
                        rounded="none"
                        iconRounded="none"
                        variant="warning"
                        icon={<TriangleAlert className="h-4 w-4" />}
                        iconVariant="warning"
                        description={t("atLeastOne")}
                    />
                )}
                {toggles.map((toggle, i) => (
                    <div key={toggle.key}>
                        {i > 0 && <div className="border-t" />}
                        <div className="py-2">
                            <SwitchField
                                label={toggle.label}
                                description={toggle.description}
                                checked={toggle.checked}
                                disabled={toggle.locked}
                                onCheckedChange={toggle.onChange}
                            />
                        </div>
                    </div>
                ))}

                {supportsDelivery && (
                    <>
                        <div className="border-t pt-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="space-y-0.5">
                                    <Text size="sm" >{t("deliveryRate.label")}</Text>
                                    <Text size="xs" >{t("deliveryRate.description")}</Text>
                                </div>
                                <div className="w-32 shrink-0">
                                <NumberField
                                    hideLabel
                                    label={t("deliveryRate.label")}
                                    placeholder="—"
                                    min={0}
                                    step={0.01}
                                    prefix="$"
                                    className="w-full"
                                    value={deliveryFlatRate ?? null}
                                    controlledOnChange={(value) =>
                                        setValue("deliveryFlatRate", value, { shouldValidate: true })
                                    }
                                />
                                </div>
                            </div>
                        </div>

                        <div className="border-t pt-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="space-y-0.5">
                                    <Text size="sm" >{t("deliveryFreeAbove.label")}</Text>
                                    <Text size="xs" >{t("deliveryFreeAbove.description")}</Text>
                                </div>
                                <div data-testid="delivery-free-above-input" className="w-32 shrink-0">
                                <NumberField
                                    hideLabel
                                    label={t("deliveryFreeAbove.label")}
                                    placeholder="—"
                                    min={0}
                                    step={0.01}
                                    prefix="$"
                                    className="w-full"
                                    value={deliveryFreeAbove ?? null}
                                    controlledOnChange={(value) =>
                                        setValue("deliveryFreeAbove", value, { shouldValidate: true })
                                    }
                                />
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </FormProvider>
    );
}
