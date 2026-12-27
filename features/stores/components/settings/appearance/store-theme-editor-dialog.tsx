"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/features/global/components/dialog/dialog";
import { DialogFormFooter } from "@/features/global/components/dialog/dialog-form-footer";
import { InputField } from "@/features/global/components/form/input-field";
import { SelectField } from "@/features/global/components/form/select-field";
import { SwitchField } from "@/features/global/components/form/switch-field";
import { Text } from "@/features/global/components/typography/text/text";
import { createStoreThemeAction } from "@/features/stores/actions/create-store-theme.action";
import { updateStoreThemeAction } from "@/features/stores/actions/update-store-theme.action";
import { StoreThemeColorField } from "@/features/stores/components/settings/appearance/store-theme-color-field";
import {
    THEME_BORDER_RADIUS_OPTIONS,
    THEME_FONT_FAMILY_OPTIONS,
    THEME_FORM_DEFAULT_VALUES,
    THEME_HEADER_LAYOUT_OPTIONS,
} from "@/features/stores/constants/store-theme.constants";
import { storeThemeSchema } from "@/features/stores/schemas/store-theme.schema";
import type { ThemeFormValues } from "@/features/stores/schemas/store-theme.schema";
import type { StoreThemeEditorDialogProps } from "@/features/stores/types/store-theme.types";

import type { StoreTheme } from "@prisma/client";

export function StoreThemeEditorDialog({
    subdomain,
    open,
    onOpenChange,
    theme,
    onSuccess,
}: StoreThemeEditorDialogProps) {
    const [isPending, startTransition] = useTransition();
    const t = useTranslations('store.appearance.themeEditor');
    const isEditing = !!theme;

    const methods = useForm<ThemeFormValues>({
        resolver: yupResolver(storeThemeSchema),
        defaultValues: theme
            ? {
                  name: theme.name,
                  primaryColor: theme.primaryColor,
                  backgroundColor: theme.backgroundColor,
                  textColor: theme.textColor,
                  borderRadius: theme.borderRadius,
                  fontFamily: theme.fontFamily,
                  headerLayout: theme.headerLayout,
                  showHeaderLogo: theme.showHeaderLogo,
                  showFooter: theme.showFooter,
              }
            : THEME_FORM_DEFAULT_VALUES,
    });

    const { reset } = methods;

    const handleOpenChange = (isOpen: boolean) => {
        if (!isOpen) {
            reset(
                theme
                    ? {
                          name: theme.name,
                          primaryColor: theme.primaryColor,
                          backgroundColor: theme.backgroundColor,
                          textColor: theme.textColor,
                          borderRadius: theme.borderRadius,
                          fontFamily: theme.fontFamily,
                          headerLayout: theme.headerLayout,
                          showHeaderLogo: theme.showHeaderLogo,
                          showFooter: theme.showFooter,
                      }
                    : THEME_FORM_DEFAULT_VALUES
            );
        }
        onOpenChange(isOpen);
    };

    const onSubmit = (values: ThemeFormValues) => {
        startTransition(async () => {
            const result =
                isEditing && theme
                    ? await updateStoreThemeAction(subdomain, theme.id, values)
                    : await createStoreThemeAction(subdomain, values);

            if (result.hasError || !result.payload) {
                toast.error(isEditing ? t('errorSave') : t('errorCreate'));
                return;
            }

            toast.success(isEditing ? t('successSave') : t('successCreate'));
            onSuccess(result.payload as StoreTheme);
            onOpenChange(false);
        });
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange} responsive="drawer-mobile">
            <DialogContent size="md" scroll="own">
                <DialogHeader className="pt-4 pb-2 shrink-0 max-lg:px-4">
                    <DialogTitle>
                        {isEditing ? t('titleEdit', { name: theme?.name }) : t('titleCreate')}
                    </DialogTitle>
                    <DialogDescription>{t('description')}</DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto pb-4 max-lg:px-4">
                    <FormProvider {...methods}>
                        <form
                            id="theme-editor-form"
                            onSubmit={methods.handleSubmit(onSubmit)}
                            className="space-y-5"
                        >
                            <InputField
                                name="name"
                                label={t('nameLabel')}
                                placeholder={t('namePlaceholder')}
                                isRequired
                            />

                            <div className="space-y-3">
                                <Text size="xs" tone="inherit" weight="medium">{t('colorsSection')}</Text>
                                <BaseSurface variant="muted" rounded="control" padding="sm" className="space-y-2">
                                    <StoreThemeColorField name="primaryColor" label={t('primaryColorLabel')} />
                                    <StoreThemeColorField name="backgroundColor" label={t('bgColorLabel')} />
                                    <StoreThemeColorField name="textColor" label={t('textColorLabel')} />
                                </BaseSurface>
                            </div>

                            <SelectField
                                name="borderRadius"
                                label={t('borderRadiusLabel')}
                                options={THEME_BORDER_RADIUS_OPTIONS}
                            />

                            <SelectField
                                name="fontFamily"
                                label={t('fontFamilyLabel')}
                                options={THEME_FONT_FAMILY_OPTIONS}
                            />

                            <SelectField
                                name="headerLayout"
                                label={t('headerLayoutLabel')}
                                options={THEME_HEADER_LAYOUT_OPTIONS}
                            />

                            <BaseSurface variant="muted" rounded="control" padding="sm" className="space-y-3">
                                <SwitchField
                                    name="showHeaderLogo"
                                    label={t('showHeaderLogo')}
                                />
                                <SwitchField
                                    name="showFooter"
                                    label={t('showFooter')}
                                />
                            </BaseSurface>
                        </form>
                    </FormProvider>
                </div>

                <DialogFormFooter
                    submit={isEditing ? "save" : "create"}
                    submitLabel={isEditing ? t('saveButton') : t('createButton')}
                    submitForm="theme-editor-form"
                    cancelLabel={t('cancelButton')}
                    onCancel={() => handleOpenChange(false)}
                    isPending={isPending}
                />
            </DialogContent>
        </Dialog>
    );
}
