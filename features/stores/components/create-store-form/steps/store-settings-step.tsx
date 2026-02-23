"use client";

import { useEffect } from "react";
import { useForm, FormProvider } from "react-hook-form";

import { Switch } from "@/features/shadcn/components/ui/switch";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";
import type { CreateStoreSettings } from "@/features/stores/types/create-store-form.types";

/**
 * StoreSettingsStep - Step 3 of store creation
 */
export function StoreSettingsStep() {
    const { values, setSettings, setStepValid } = useCreateStoreContext();
    const { settings } = values;

    const methods = useForm<CreateStoreSettings>({
        defaultValues: settings,
        mode: "onChange",
    });

    const {
        setValue,
    } = methods;

    // Update step validation status
    useEffect(() => {
        setStepValid(3, true); // Always valid for now as it's just a placeholder
    }, [setStepValid]);

    return (
        <FormProvider {...methods}>
            <div className="space-y-6">
                <div className="space-y-2">
                    <h2 className="text-xl font-semibold">Configuración Inicial</h2>
                    <p className="text-sm text-muted-foreground">
                        Ajustes de visibilidad de tu tienda
                    </p>
                </div>

                <div className="space-y-4">
                    <div className="flex items-center space-x-2 pt-2">
                        <Switch
                            id="isPublic"
                            checked={settings.isPublic}
                            onCheckedChange={(checked: boolean) => {
                                setValue("isPublic", checked);
                                setSettings({ isPublic: checked });
                            }}
                        />
                        <div className="grid gap-1.5 leading-none">
                            <label
                                htmlFor="isPublic"
                                className="text-sm font-medium leading-none"
                            >
                                Tienda Pública
                            </label>
                            <p className="text-xs text-muted-foreground">
                                Permite que los clientes vean tu catálogo inmediatamente.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </FormProvider>
    );
}
