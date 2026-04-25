"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { Loader } from "lucide-react";
import { useTransition } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/features/global/components/button/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/features/global/components/dialog/dialog";
import { InputField } from "@/features/global/components/form/input-field";
import { SelectField } from "@/features/global/components/form/select-field";
import { SwitchField } from "@/features/global/components/form/switch-field";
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
                toast.error(isEditing ? "Error al guardar el tema" : "Error al crear el tema");
                return;
            }

            toast.success(isEditing ? "Tema guardado" : "Tema creado");
            onSuccess(result.payload as StoreTheme);
            onOpenChange(false);
        });
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange} responsive="drawer-mobile">
            <DialogContent size="md" className="overflow-hidden flex flex-col max-h-[90vh]">
                <DialogHeader className="px-4 pt-4 pb-2 shrink-0">
                    <DialogTitle>
                        {isEditing ? `Editar "${theme?.name}"` : "Nuevo tema"}
                    </DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto px-4 pb-4">
                    <FormProvider {...methods}>
                        <form
                            id="theme-editor-form"
                            onSubmit={methods.handleSubmit(onSubmit)}
                            className="space-y-5"
                        >
                            <InputField
                                name="name"
                                label="Nombre del tema"
                                placeholder="Ej: Tema oscuro, Temporada verano..."
                                isRequired
                            />

                            <div className="space-y-3">
                                <p className="text-sm font-medium">Colores</p>
                                <div className="space-y-2 rounded-lg border border-border p-3">
                                    <StoreThemeColorField name="primaryColor" label="Color primario" />
                                    <StoreThemeColorField name="backgroundColor" label="Fondo" />
                                    <StoreThemeColorField name="textColor" label="Texto" />
                                </div>
                            </div>

                            <SelectField
                                name="borderRadius"
                                label="Redondeo de bordes"
                                options={THEME_BORDER_RADIUS_OPTIONS}
                            />

                            <SelectField
                                name="fontFamily"
                                label="Tipografía"
                                options={THEME_FONT_FAMILY_OPTIONS}
                            />

                            <SelectField
                                name="headerLayout"
                                label="Alineación del encabezado"
                                options={THEME_HEADER_LAYOUT_OPTIONS}
                            />

                            <div className="space-y-3 rounded-lg border border-border p-3">
                                <SwitchField
                                    name="showHeaderLogo"
                                    label="Mostrar logo en el encabezado"
                                />
                                <SwitchField
                                    name="showFooter"
                                    label="Mostrar pie de página"
                                />
                            </div>
                        </form>
                    </FormProvider>
                </div>

                <div className="shrink-0 flex justify-end gap-2 border-t border-border px-4 py-3">
                    <Button variant="outline" onClick={() => handleOpenChange(false)}>
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="theme-editor-form"
                        disabled={isPending}
                    >
                        {isPending && <Loader className="size-4 animate-spin" />}
                        {isEditing ? "Guardar cambios" : "Crear tema"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
