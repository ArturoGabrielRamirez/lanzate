"use client";

import "@ncdai/react-wheel-picker/style.css";

import * as WheelPickerPrimitive from "@ncdai/react-wheel-picker";

import { cn } from "@/features/shadcn/utils/cn";

type WheelPickerOption = WheelPickerPrimitive.WheelPickerOption;
type WheelPickerClassNames = WheelPickerPrimitive.WheelPickerClassNames;

function WheelPickerWrapper({
    className,
    ...props
}: React.ComponentProps<typeof WheelPickerPrimitive.WheelPickerWrapper>) {
    return (
        <WheelPickerPrimitive.WheelPickerWrapper
            className={cn(
                "rounded-lg bg-white px-1 shadow-sm ring ring-black/5 dark:bg-zinc-900 dark:ring-white/15",
                className
            )}
            {...props}
        />
    );
}

function WheelPicker({
    classNames,
    ...props
}: WheelPickerPrimitive.WheelPickerProps) {
    return (
        <WheelPickerPrimitive.WheelPicker
            classNames={{
                optionItem: cn("text-zinc-400 dark:text-zinc-500", classNames?.optionItem),
                highlightWrapper: cn(
                    "bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50",
                    classNames?.highlightWrapper
                ),
            }}
            {...props}
        />
    );
}

export { WheelPicker, WheelPickerWrapper };
export type { WheelPickerClassNames, WheelPickerOption };
