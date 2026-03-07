"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useCreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import { branchContactSchema } from "@/features/stores/schemas/branch.schema";
import type { CreateBranchContact } from "@/features/stores/types/create-branch-form.types";

/**
 * ContactStep - Step 2 of branch creation
 */
export function ContactStep() {
    const t = useTranslations("store.create.branch.steps.contact");
    const { values, setValues, setStepValid } = useCreateBranchContext();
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

    // Sync form values and validation to context using generic hook
    useFormStepSync(
        control,
        isValid,
        2,
        (data) => setValues({ contact: data }),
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

                <div className="grid gap-4 md:grid-cols-2">
                    <InputField
                        name="phone"
                        label={t("phoneLabel")}
                        placeholder={t("phonePlaceholder")}
                    />
                    <InputField
                        name="email"
                        label={t("emailLabel")}
                        placeholder={t("emailPlaceholder")}
                        type="email"
                    />
                </div>
            </div>
        </FormProvider>
    );
}
