"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useEffect } from "react";
import { useForm, FormProvider, useWatch } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { branchContactSchema } from "@/features/stores/schemas/branch.schema";
import type { CreateBranchContact } from "@/features/stores/types/create-branch-form.types";

/**
 * ContactStep - Step 2 of branch creation
 */
export function ContactStep() {
    const { values, setContact, setStepValid } = useCreateBranchContext();
    const { contact } = values;

    const methods = useForm<CreateBranchContact>({
        resolver: yupResolver(branchContactSchema),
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
            setContact(formValues as CreateBranchContact);
        }
    }, [formValues, setContact]);

    // Update step validation status - Contact is optional so it's always valid if schemas says so
    useEffect(() => {
        setStepValid(2, isValid);
    }, [isValid, setStepValid]);

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold">Información de Contacto</h2>
                    <p className="text-sm text-muted-foreground">
                        Datos de comunicación para esta sucursal (opcional)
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
                        placeholder="Ej: sucursal@ejemplo.com"
                        type="email"
                    />
                </div>
            </div>
        </FormProvider>
    );
}
