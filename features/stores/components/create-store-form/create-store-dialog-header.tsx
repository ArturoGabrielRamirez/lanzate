"use client";

import { useTranslations } from "next-intl";

import {
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/features/global/components/dialog/dialog";
import { useCreateStoreContext } from "@/features/stores/components/create-store-form/create-store-provider";

const STEP_KEYS: Record<number, string> = {
    1: "basicInfo",
    2: "media",
    3: "contact",
    4: "fulfillment",
    5: "settings",
};

export function CreateStoreDialogHeader() {
    const { step } = useCreateStoreContext();
    const t = useTranslations("store.create.form.steps");
    const stepKey = STEP_KEYS[step];

    return (
        <DialogHeader className="px-6 pt-6 pb-2">
            <DialogTitle>{stepKey ? t(`${stepKey}.title`) : ""}</DialogTitle>
            {step !== 1 && <DialogDescription>{stepKey ? t(`${stepKey}.description`) : ""}</DialogDescription>}
        </DialogHeader>
    );
}
