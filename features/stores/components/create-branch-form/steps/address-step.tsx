"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useEffect } from "react";
import { useForm, FormProvider, useWatch } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { branchAddressSchema } from "@/features/stores/schemas/branch.schema";
import type { CreateBranchAddress } from "@/features/stores/types/create-branch-form.types";

/**
 * AddressStep - Step 3 of branch creation
 */
export function AddressStep() {
    const { values, setAddress, setStepValid } = useCreateBranchContext();
    const { address } = values;

    const methods = useForm<CreateBranchAddress>({
        resolver: yupResolver(branchAddressSchema),
        defaultValues: address,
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
            setAddress(formValues as CreateBranchAddress);
        }
    }, [formValues, setAddress]);

    // Update step validation status
    useEffect(() => {
        setStepValid(3, isValid);
    }, [isValid, setStepValid]);

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold">Ubicación</h2>
                    <p className="text-sm text-muted-foreground">
                        Ingresa la dirección física de esta sucursal
                    </p>
                </div>

                <div className="space-y-4">
                    <InputField
                        name="address"
                        label="Dirección"
                        placeholder="Ej: Av. Principal 123, Ciudad"
                        as="textarea"
                    />

                    <div className="flex items-center justify-center p-8 border-2 border-dashed rounded-lg bg-muted/30">
                        <div className="text-center space-y-2">
                            <p className="text-sm font-medium">Marcador de Mapa (Próximamente)</p>
                            <p className="text-xs text-muted-foreground">
                                La integración con Google Maps se añadirá en una versión posterior.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </FormProvider>
    );
}
