"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { branchAddressSchema } from "@/features/stores/schemas/branch.schema";
import type { CreateBranchAddress } from "@/features/stores/types/create-branch-form.types";

/**
 * AddressStep - Step 3 of branch creation
 */
export function AddressStep() {
    const t = useTranslations("store.create.branch.steps.address");
    const { values, setValues, setStepValid } = useCreateBranchContext();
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

    // Sync form values and validation to context using generic hook
    useFormStepSync(
        control,
        isValid,
        3,
        (data) => setValues({ address: data }),
        setStepValid
    );

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold">{t("title")}</h2>
                    <p className="text-sm text-muted-foreground">
                        {t("description")}
                    </p>
                </div>

                <div className="space-y-4">
                    <InputField
                        name="address"
                        label={t("addressLabel")}
                        placeholder={t("addressPlaceholder")}
                        as="textarea"
                    />

                    <div className="flex items-center justify-center p-8 border-2 border-dashed rounded-lg bg-muted/30">
                        <div className="text-center space-y-2">
                            <p className="text-sm font-medium">{t("mapTitle")}</p>
                            <p className="text-xs text-muted-foreground">
                                {t("mapDescription")}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </FormProvider>
    );
}
