"use client";

import { Controller, useFormContext } from "react-hook-form";

import { FIELD_HEIGHT_CLASSNAME, FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";
import { Label } from "@/features/shadcn/components/ui/label";
import { cn } from "@/features/shadcn/utils/cn";
import type { StoreThemeColorFieldProps } from "@/features/stores/types/store-theme.types";

export function StoreThemeColorField({ name, label }: StoreThemeColorFieldProps) {
    const { control } = useFormContext();

    return (
        <Controller
            control={control}
            name={name}
            render={({ field }) => (
                <div className="flex items-center justify-between gap-3">
                    <Label htmlFor={name} className="text-sm font-medium">
                        {label}
                    </Label>
                    <div className="flex items-center gap-2">
                        <div
                            className="size-6 border border-border"
                            style={{ backgroundColor: field.value }}
                        />
                        <input
                            id={name}
                            type="color"
                            value={field.value}
                            onChange={(e) => field.onChange(e.target.value)}
                            className={cn(
                                FIELD_HEIGHT_CLASSNAME,
                                FIELD_RADIUS_CLASSNAME,
                                "w-16 cursor-pointer border border-border bg-background p-0.5",
                                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            )}
                        />
                    </div>
                </div>
            )}
        />
    );
}
