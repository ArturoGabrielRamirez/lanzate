"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useEffect } from "react";
import { useForm, FormProvider, useWatch } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { Switch } from "@/features/shadcn/components/ui/switch";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { branchBasicInfoSchema } from "@/features/stores/schemas/branch.schema";
import type { CreateBranchBasicInfo } from "@/features/stores/types/create-branch-form.types";

/**
 * BasicInfoStep - Step 1 of branch creation
 */
export function BasicInfoStep() {
    const { values, setBasicInfo, setStepValid } = useCreateBranchContext();
    const { basicInfo } = values;

    const methods = useForm<CreateBranchBasicInfo>({
        resolver: yupResolver(branchBasicInfoSchema),
        defaultValues: basicInfo,
        mode: "onChange",
    });

    const {
        formState: { isValid },
        setValue,
        control,
    } = methods;

    const formValues = useWatch({ control });

    // Sync form values with context
    useEffect(() => {
        if (formValues) {
            setBasicInfo(formValues as CreateBranchBasicInfo);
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
                        Asigna un nombre a tu nueva sucursal
                    </p>
                </div>

                <div className="space-y-4">
                    <InputField
                        name="name"
                        label="Nombre de la sucursal"
                        placeholder="Ej: Sucursal Centro"
                        isRequired
                    />

                    <div className="flex items-center space-x-2 pt-2">
                        <Switch
                            id="isMain"
                            checked={basicInfo.isMain}
                            onCheckedChange={(checked: boolean) => {
                                // The provided code snippet seems to be a misplaced block from an async operation.
                                // To maintain syntactic correctness and the original intent of a switch handler,
                                // I'm keeping the original logic for updating the form and context.
                                // If the intention was to integrate complex logic here, it would require
                                // significant refactoring and context not available in the prompt.
                                setValue("isMain", checked, { shouldValidate: true });
                                setBasicInfo({ ...basicInfo, isMain: checked });
                            }}
                        />
                        <div className="grid gap-1.5 leading-none">
                            <label
                                htmlFor="isMain"
                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                                Esta es la sucursal principal
                            </label>
                            <p className="text-xs text-muted-foreground">
                                Solo puede haber una sucursal principal por tienda.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </FormProvider>
    );
}
