"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Mail, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { createStoreContactSchema } from "@/features/stores/schemas/schemaFactory";
import type { CreateStoreContact } from "@/features/stores/types/create-store-form.types";

import type { Resolver } from "react-hook-form";

/**
 * StoreContactStep - Step 2 of store creation (Contact for main branch)
 */
export function StoreContactStep() {
    const t = useTranslations();
    const tForm = useTranslations("store.create.form");
    const { values, setValues, setStepValid } = useCreateStoreContext();
    const { contact } = values;

    // Use specific store contact schema
    const contactSchema = createStoreContactSchema((key) => t(key));

    const methods = useForm<CreateStoreContact>({
        resolver: yupResolver(contactSchema) as Resolver<CreateStoreContact>,
        defaultValues: contact,
        mode: "onChange",
    });

    const {
        formState: { isValid },
        control,
    } = methods;

    // Sync form values and validation to context using generic hook
    useFormStepSync(
        control,
        isValid,
        3,
        (data) => setValues({ contact: data }),
        setStepValid
    );

    return (
        <FormProvider {...methods}>
            <div className="grid gap-4 md:grid-cols-2">
                <InputField
                    name="phone"
                    label={tForm("fields.phone.label")}
                    placeholder={tForm("fields.phone.placeholder")}
                    tooltip={tForm("fields.phone.tooltip")}
                    startIcon={<Phone className="h-4 w-4" />}
                />
                <InputField
                    name="email"
                    label={tForm("fields.email.label")}
                    placeholder={tForm("fields.email.placeholder")}
                    tooltip={tForm("fields.email.tooltip")}
                    startIcon={<Mail className="h-4 w-4" />}
                    type="email"
                />
            </div>
        </FormProvider>
    );
}
