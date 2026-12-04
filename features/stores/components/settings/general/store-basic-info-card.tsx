"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { StoreIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { FormProvider, useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { InputField } from "@/features/global/components/form";
import { SettingsSection } from "@/features/global/components/settings-section";
import { translateMessageKey } from "@/features/global/utils/translate-message-key";
import { updateStoreBasicInfoAction } from "@/features/stores/actions/update-store-basic-info.action";
import { storeBasicInfoSchema } from "@/features/stores/schemas/store.schema";
import type {
  StoreBasicInfoCardProps,
  StoreBasicInfoFormState,
} from "@/features/stores/types/general-settings.types";

const basicInfoFormSchema = storeBasicInfoSchema.pick(["name", "description"]);

export function StoreBasicInfoCard({ storeId, initialValues }: StoreBasicInfoCardProps) {
  const t = useTranslations("store.settings.general");
  const tForm = useTranslations("store.create.form");
  const tRoot = useTranslations();
  const [isPending, startTransition] = useTransition();

  // Last saved values: the form compares against these to know whether there is something to save.
  const [saved, setSaved] = useState<StoreBasicInfoFormState>({
    name: initialValues.name,
    description: initialValues.description ?? "",
  });

  const methods = useForm<StoreBasicInfoFormState>({
    resolver: yupResolver(basicInfoFormSchema) as Resolver<StoreBasicInfoFormState>,
    defaultValues: saved,
    mode: "onChange",
  });

  const watched = useWatch({ control: methods.control });
  const isDirty =
    (watched.name ?? "").trim() !== saved.name ||
    (watched.description ?? "").trim() !== saved.description;

  const handleSave = methods.handleSubmit((values) => {
    const next = { name: values.name.trim(), description: (values.description ?? "").trim() };
    startTransition(async () => {
      const result = await updateStoreBasicInfoAction({ storeId, ...next });
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, tRoot, t("basicInfo.saveError")));
        return;
      }
      setSaved(next);
      methods.reset(next);
      toast.success(t("basicInfo.saveSuccess"));
    });
  });

  return (
    <SettingsSection
      tag={t("basicInfo.tag")}
      title={t("basicInfo.title")}
      description={t("basicInfo.description")}
      status={isDirty ? <Badge variant="warning">{t("basicInfo.unsaved")}</Badge> : undefined}
      footer={
        isDirty ? (
          <div className="flex justify-end p-3">
            <Button size="sm" onClick={handleSave} isLoading={isPending} data-settings-save>
              {t("basicInfo.save")}
            </Button>
          </div>
        ) : undefined
      }
    >
        <FormProvider {...methods}>
          <InputField
            name="name"
            label={t("basicInfo.nameLabel")}
            placeholder={tForm("fields.name.placeholder")}
            startIcon={<StoreIcon className="h-4 w-4" />}
            maxLength={100}
            disabled={isPending}
            isRequired
          />
          <InputField
            name="description"
            label={t("basicInfo.descriptionLabel")}
            placeholder={tForm("fields.description.placeholder")}
            as="textarea"
            minHeight="80px"
            rows={3}
            maxLength={500}
            disabled={isPending}
          />
        </FormProvider>
    </SettingsSection>
  );
}
