"use client";

import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";

const STEP_HEADER_CONFIGS: Record<number, { title: string; subtitle: string }> = {
    1: { title: "Información Básica", subtitle: "Ingresa el nombre y la URL de tu tienda." },
    2: { title: "Imagen de Tienda", subtitle: "Agrega el logo y la imagen de portada de tu tienda." },
    3: { title: "Contacto", subtitle: "Agrega los datos de contacto de tu tienda." },
    4: { title: "Ajustes", subtitle: "Configura la visibilidad y ajustes iniciales de tu tienda." },
};

export function CreateStoreDialogHeader() {
    const { step } = useCreateStoreContext();
    const config = STEP_HEADER_CONFIGS[step];

    return (
        <DialogHeader className="px-6 pt-6 pb-2 text-left">
            <DialogTitle>{config?.title}</DialogTitle>
            <DialogDescription>{config?.subtitle}</DialogDescription>
        </DialogHeader>
    );
}
