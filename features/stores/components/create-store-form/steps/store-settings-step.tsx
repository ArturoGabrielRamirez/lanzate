"use client";

import { Globe, Info } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";
import { useStepValidation } from "@/features/global/multi-step-form/hooks";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";

/**
 * StoreSettingsStep - Step 3 of store creation
 */
export function StoreSettingsStep() {
    const tForm = useTranslations("store.create.form");
    const tFields = useTranslations("store.create.form.fields");
    const { values, setValues, setStepValid } = useCreateStoreContext();
    const { settings } = values;

    // Always valid
    useStepValidation(true, 4, setStepValid);

    return (
        <div className="space-y-3">
            <Item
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
                layout="horizontal"
                size="sm"
                padding="sm"
                rounded="md"
                variant="info"
                icon={<Info className="h-4 w-4" />}
                iconVariant="info"
                description={tFields("branchSetupHint")}
            />
        </div>
    );
}
