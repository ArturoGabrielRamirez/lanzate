"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { Text } from "@/features/global/components/typography/text/text";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import {
    useCreateBranchContext,
    useBranchFormMeta,
} from "@/features/stores/components/create-branch-form/create-branch-provider";
import { branchBasicInfoSchema } from "@/features/stores/schemas/branch.schema";
import type { CreateBranchBasicInfo } from "@/features/stores/types/create-branch-form.types";

/**
 * BasicInfoStep - Step 1 of branch creation
 */
export function BasicInfoStep() {
    const t = useTranslations("store.create.branch.steps.basicInfo");
    const { values, setValues, setStepValid } = useCreateBranchContext();
    const { isEditMode } = useBranchFormMeta();
    const { basicInfo } = values;

    const methods = useForm<CreateBranchBasicInfo>({
        resolver: yupResolver(branchBasicInfoSchema),
        defaultValues: basicInfo,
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
        1,
        (data) => setValues({ basicInfo: data }),
        setStepValid
    );

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-4">
                    <InputField
                        name="name"
                        label={t("nameLabel")}
                        placeholder={t("namePlaceholder")}
                        isRequired
                    />

                    {isEditMode && (
                        <div className="grid gap-1.5 leading-none pt-2">
                            <span className="text-sm font-medium leading-none">
                                {t("isMainLabel")}
                            </span>
                            <Text size="caption">
                                {basicInfo.isMain ? t("isMainReadonlyIsMain") : t("isMainReadonlyNotMain")}
                            </Text>
                        </div>
                    )}
                </div>
            </div>
        </FormProvider>
    );
}
