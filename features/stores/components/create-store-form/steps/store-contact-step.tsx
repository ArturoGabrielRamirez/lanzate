"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useForm, FormProvider, useWatch } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { createStoreContactSchema } from "@/features/stores/schemas/schemaFactory";
import type { CreateStoreContact } from "@/features/stores/types/create-store-form.types";

import type { Resolver } from "react-hook-form";

/**
 * StoreContactStep - Step 2 of store creation (Contact for main branch)
 */
export function StoreContactStep() {
    const t = useTranslations();
    const { values, setContact, setStepValid } = useCreateStoreContext();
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

    const formValues = useWatch({ control });

    // Sync form values with context
    useEffect(() => {
        if (formValues) {
            setContact(formValues as CreateStoreContact);
        }
    }, [formValues, setContact]);

    // Update step validation status
    useEffect(() => {
        setStepValid(2, isValid);
    }, [isValid, setStepValid]);

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold">Información de Contacto</h2>
                    <p className="text-sm text-muted-foreground">
                        Datos para tu sucursal principal
                    </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <InputField
                        name="phone"
                        label="Teléfono"
                        placeholder="Ej: +1 234 567 890"
                    />
                    <InputField
                        name="email"
                        label="Email"
                        placeholder="Ej: contacto@tutienda.com"
                        type="email"
                    />
                </div>
            </div>
        </FormProvider>
    );
}
