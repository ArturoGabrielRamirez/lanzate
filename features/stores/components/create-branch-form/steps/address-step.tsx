"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { Text } from "@/features/global/components/typography/text/text";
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
                <div className="space-y-4">
                    <InputField
                        name="address"
                        label={t("addressLabel")}
                        placeholder={t("addressPlaceholder")}
                        as="textarea"
                    />

                    <div className="flex items-center justify-center p-8 border-2 border-dashed rounded-lg bg-muted/30">
                        <div className="text-center space-y-2">
                            <Text size="xs" tone="inherit" weight="medium">{t("mapTitle")}</Text>
                            <Text size="caption">
                                {t("mapDescription")}
                            </Text>
                        </div>
                    </div>
                </div>
            </div>
        </FormProvider>
    );
}
