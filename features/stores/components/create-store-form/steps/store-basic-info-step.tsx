"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { StoreIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useForm, FormProvider, useWatch } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { createStoreSchema } from "@/features/stores/schemas/schemaFactory";
import type { CreateStoreBasicInfo } from "@/features/stores/types/create-store-form.types";

import type { Resolver } from "react-hook-form";

/**
 * StoreBasicInfoStep - Step 1 of store creation
 */
export function StoreBasicInfoStep() {
    const t = useTranslations();
    const tForm = useTranslations("store.create.form");
    const { values, setBasicInfo, setStepValid } = useCreateStoreContext();
    const { basicInfo } = values;

    // Create validation schema with translation function
    const storeSchema = createStoreSchema((key) => t(key));

    const methods = useForm<CreateStoreBasicInfo>({
        resolver: yupResolver(storeSchema) as Resolver<CreateStoreBasicInfo>,
        defaultValues: basicInfo,
        mode: "onChange",
    });

    const {
        formState: { isValid },
        control,
    } = methods;

    const formValues = useWatch({ control });

    // Sync form values with context
    useEffect(() => {
        if (formValues) {
            setBasicInfo(formValues as CreateStoreBasicInfo);
        }
    }, [formValues, setBasicInfo]);

    // Update step validation status
    useEffect(() => {
        setStepValid(1, isValid);
    }, [isValid, setStepValid]);

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold">Información Básica</h2>
                    <p className="text-sm text-muted-foreground">
                        Comienza configurando el nombre y el acceso de tu tienda
                    </p>
                </div>

                <div className="space-y-4">
                    <InputField
                        name="name"
                        label={tForm("fields.name.label")}
                        placeholder={tForm("fields.name.placeholder")}
                        tooltip={tForm("fields.name.tooltip")}
                        startIcon={<StoreIcon className="h-4 w-4" />}
                        isRequired
                    />

                    <InputField
                        name="description"
                        label={tForm("fields.description.label")}
                        placeholder={tForm("fields.description.placeholder")}
                        description={tForm("fields.description.tooltip")}
                        as="textarea"
                        minHeight="80px"
                        rows={3}
                    />

                    <InputField
                        name="subdomain"
                        label={tForm("fields.subdomain.label")}
                        placeholder={tForm("fields.subdomain.placeholder")}
                        tooltip={tForm("fields.subdomain.tooltip")}
                        startText={tForm("fields.subdomain.prefix")}
                        endText={tForm("fields.subdomain.suffix")}
                        isRequired
                    />
                </div>
            </div>
        </FormProvider>
    );
}
