"use client";

import { Globe, Percent } from "lucide-react";
import { useTranslations } from "next-intl";

import { NumberField } from "@/features/global/components/form/number-field";
import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { StoreStepHint } from "@/features/stores/components/create-store-form/store-step-hint";

/**
 * StoreSettingsStep - Step 5 of store creation
 */
export function StoreSettingsStep() {
    const tForm = useTranslations("store.create.form");
    const { values, setValues, setStepValid } = useCreateStoreContext();
    const { settings } = values;

    // Always valid
    useStepValidation(true, 5, setStepValid);

    const taxEnabled = settings.taxRate !== null && settings.taxRate > 0;

    return (
        <div className="space-y-3">
            <StoreStepHint stepKey="settings" />
            <Item
              rounded="none"
              iconRounded="none"
                layout="horizontal"
                size="md"
                icon={<Globe className="h-5 w-5" />}
                iconVariant="primary"
                label={tForm("fields.isPublic.label")}
                description={tForm("fields.isPublic.description")}
                interactive
                hover="primary"
                selected={settings.isPublic}
                onClick={() =>
                    setValues({ settings: { ...settings, isPublic: !settings.isPublic } })
                }
            />

            <Item
              rounded="none"
              iconRounded="none"
                layout="horizontal"
                size="md"
                icon={<Percent className="h-5 w-5" />}
                iconVariant="primary"
                label={tForm("fields.taxRate.label")}
                description={tForm("fields.taxRate.description")}
                interactive
                hover="primary"
                selected={taxEnabled}
                onClick={() =>
                    setValues({
                        settings: {
                            ...settings,
                            taxRate: taxEnabled ? null : (settings.taxRate ?? 21),
                        },
                    })
                }
            />
            {taxEnabled && (
                <div className="pl-1">
                    <NumberField
                        label={tForm("fields.taxRate.label")}
                        hideLabel
                        value={settings.taxRate}
                        controlledOnChange={(value) => setValues({ settings: { ...settings, taxRate: value } })}
                        suffix="%"
                        min={0}
                        max={100}
                        step={0.01}
                    />
                </div>
            )}
        </div>
    );
}
