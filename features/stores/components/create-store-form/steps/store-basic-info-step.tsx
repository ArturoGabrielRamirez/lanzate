"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Building2, Lock, Pencil, StoreIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm, FormProvider, useWatch, type Resolver } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { Item } from "@/features/global/components/item/item";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { slugify } from "@/features/global/utils";
import { ConceptHelpPanel, ConceptHelpToggle } from "@/features/onboarding/guides/components/concept-help-button";
import { Collapsible } from "@/features/shadcn/components/ui/collapsible";
import { InputGroupButton } from "@/features/shadcn/components/ui/input-group";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import { StoreStepHint } from "@/features/stores/components/create-store-form/store-step-hint";
import { createStoreSchema } from "@/features/stores/schemas/schemaFactory";
import type { CreateStoreBasicInfo } from "@/features/stores/types/create-store-form.types";

/**
 * StoreBasicInfoStep - Step 1 of store creation
 *
 * The subdomain field auto-fills from the store name while locked.
 * The lock icon can be toggled to allow manual editing.
 */
export function StoreBasicInfoStep() {
    const tForm = useTranslations("store.create.form");
    const tBranch = useTranslations("onboarding.guides.storeBranch");
    const { values, setValues, setStepValid } = useCreateStoreContext();
    const { basicInfo } = values;

    const storeSchema = createStoreSchema();

    const methods = useForm<CreateStoreBasicInfo>({
        resolver: yupResolver(storeSchema) as Resolver<CreateStoreBasicInfo>,
        defaultValues: basicInfo,
        mode: "onChange",
    });

    const { setValue, control, formState: { isValid } } = methods;

    const [subdomainLocked, setSubdomainLocked] = useState(true);

    // Auto-generate subdomain from name when locked
    const name = useWatch({ control, name: "name" });
    useEffect(() => {
        if (name && subdomainLocked) {
            setValue("subdomain", slugify(name), { shouldValidate: true });
        }
    }, [name, subdomainLocked, setValue]);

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
            <div className="space-y-4">
                <StoreStepHint stepKey="basicInfo" text="description" variant="warning" />

                <InputField
                    name="name"
                    label={tForm("fields.name.label")}
                    placeholder={tForm("fields.name.placeholder")}
                    tooltip={tForm("fields.name.tooltip")}
                    startIcon={<StoreIcon className="h-4 w-4" />}
                    isRequired
                />

                {/* Always visible (not a first-time guide): the main branch is created with the store */}
                {/* The "?" opens its diagram right under the note (inline: a popover would be cut by the dialog) */}
                <Collapsible className="flex min-w-0 flex-col gap-2">
                    <Item
                        layout="horizontal"
                        size="sm"
                        padding="sm"
                        rounded="none"
                        iconRounded="none"
                        variant="info"
                        icon={<Building2 className="h-4 w-4" />}
                        iconVariant="info"
                        description={tBranch.rich("note", { b: (chunks) => <strong>{chunks}</strong> })}
                        descriptionClassName="whitespace-normal overflow-visible"
                        suffix={<ConceptHelpToggle label={tBranch("helpLabel")} />}
                    />
                    <ConceptHelpPanel variant="storeBranch" />
                </Collapsible>

                <InputField
                    name="description"
                    label={tForm("fields.description.label")}
                    placeholder={tForm("fields.description.placeholder")}
                    description={tForm("fields.description.tooltip")}
                    as="textarea"
                    minHeight="80px"
                    rows={3}
                />

                <InputField
                    name="subdomain"
                    label={tForm("fields.subdomain.label")}
                    placeholder={tForm("fields.subdomain.placeholder")}
                    tooltip={tForm("fields.subdomain.tooltip")}
                    startText={tForm("fields.subdomain.prefix")}
                    endText={tForm("fields.subdomain.suffix")}
                    readOnly={subdomainLocked}
                    isRequired
                    endIcon={
                        <InputGroupButton
                            variant="ghost"
                            size="icon-xs"
                            type="button"
                            aria-label={subdomainLocked ? tForm("fields.subdomain.editAria") : tForm("fields.subdomain.lockAria")}
                            onClick={() => setSubdomainLocked((prev) => !prev)}
                        >
                            {subdomainLocked ? (
                                <Pencil className="h-3.5 w-3.5" />
                            ) : (
                                <Lock className="h-3.5 w-3.5" />
                            )}
                        </InputGroupButton>
                    }
                />
            </div>
        </FormProvider>
    );
}
