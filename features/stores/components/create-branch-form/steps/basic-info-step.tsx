"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { Switch } from "@/features/shadcn/components/ui/switch";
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
    const { isMainLocked, isEditMode } = useBranchFormMeta();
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

                    {isEditMode ? (
                        <div className="grid gap-1.5 leading-none pt-2">
                            <span className="text-sm font-medium leading-none">
                                {t("isMainLabel")}
                            </span>
                            <p className="text-xs text-muted-foreground">
                                {basicInfo.isMain ? t("isMainReadonlyIsMain") : t("isMainReadonlyNotMain")}
                            </p>
                        </div>
                    ) : (
                        <div className="flex items-center space-x-2 pt-2">
                            <Switch
                                id="isMain"
                                checked={basicInfo.isMain}
                                disabled={isMainLocked}
                                onCheckedChange={(checked: boolean) => {
                                    if (isMainLocked) return;
                                    setValue("isMain", checked, { shouldValidate: true });
                                    setValues({ basicInfo: { ...basicInfo, isMain: checked } });
                                }}
                            />
                            <div className="grid gap-1.5 leading-none">
                                <label
                                    htmlFor="isMain"
                                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                >
                                    {t("isMainLabel")}
                                </label>
                                <p className="text-xs text-muted-foreground">
                                    {isMainLocked ? t("isMainLockedHelper") : t("isMainHelper")}
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </FormProvider>
    );
}
