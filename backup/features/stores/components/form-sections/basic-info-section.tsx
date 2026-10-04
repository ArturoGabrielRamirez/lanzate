"use client"

import { StoreIcon } from "lucide-react"
import { useTranslations } from "next-intl"

import { AccordionTriggerWithValidation } from "@/features/branches/components/accordion-trigger-with-validation"
import { InputField } from "@/features/global/components/form/input-field"
import { AccordionContent, AccordionItem } from "@/features/shadcn/components/ui/accordion"
import { type BasicInfoSectionProps } from "@/features/stores/types"

function BasicInfoSection({ store, subdomain, onSubdomainChange, mode, onNameChange }: BasicInfoSectionProps) {
    const t = useTranslations(mode === 'create' ? "store.create-store" : "store.edit-store")

    return (
        <AccordionItem value="item-1">
            <AccordionTriggerWithValidation keys={["name", "description", "subdomain"]}>
                <span className="flex items-center gap-2">
                    <StoreIcon className="size-4" />
                    Basic info
                </span>
            </AccordionTriggerWithValidation>
            <AccordionContent className="space-y-4">
                <InputField
                    name="name"
                    label={t("nombre")}
                    placeholder={t("nombre")}
                    type="text"
                    defaultValue={store?.name}
                    onChange={onNameChange ?? undefined}
                />
                <InputField
                    name="description"
                    label={t("description-field")}
                    placeholder={t("description-field")}
                    type="text"
                    defaultValue={store?.description || ""}
                />
                <div className="relative grid grid-cols-[1fr_auto] gap-2 items-end">
                    <InputField
                        name="subdomain"
                        label={t("subdominio")}
                        type="text"
                        placeholder={t("subdominio")}
                        onChange={onSubdomainChange}
                        defaultValue={subdomain}
                    />
                    <span className="text-muted-foreground pointer-events-none select-none">
                        .lanzate.com
                    </span>
                </div>
            </AccordionContent>
        </AccordionItem>
    )
}

export { BasicInfoSection }
