"use client";

import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { WheelPicker, WheelPickerWrapper } from "@/features/shadcn/components/wheel-picker";
import type { TimePickerFieldProps } from "@/features/stores/types/branch";

const HOURS = Array.from({ length: 24 }, (_, i) => ({
    value: i.toString().padStart(2, "0"),
    label: i.toString().padStart(2, "0"),
}));

const MINUTES = Array.from({ length: 12 }, (_, i) => ({
    value: (i * 5).toString().padStart(2, "0"),
    label: (i * 5).toString().padStart(2, "0"),
}));

export function TimePickerField({ value, onChange }: TimePickerFieldProps) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const [hours, rawMinutes] = (value || "09:00").split(":");
    const minutes = (Math.round(parseInt(rawMinutes || "0", 10) / 5) * 5 % 60)
        .toString().padStart(2, "0");

    useEffect(() => {
        if (!isOpen) return;
        const handleMouseDown = (e: MouseEvent) => {
            if (!containerRef.current?.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        // Defer one tick so the opening click doesn't immediately close
        const timer = setTimeout(() => document.addEventListener("mousedown", handleMouseDown), 0);
        return () => {
            clearTimeout(timer);
            document.removeEventListener("mousedown", handleMouseDown);
        };
    }, [isOpen]);

    const handleHoursChange = (v: unknown) =>
        onChange(`${v as string}:${minutes || "00"}`);

    const handleMinutesChange = (v: unknown) =>
        onChange(`${hours || "09"}:${v as string}`);

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className="flex h-9 w-full items-center justify-start gap-2 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
                <Clock className="size-4 text-muted-foreground" />
                <span className="tabular-nums">{value || "09:00"}</span>
            </button>

            {isOpen && (
                <div className="absolute left-0 top-full z-50 mt-1 w-40 rounded-md border bg-popover p-1 shadow-md">
                    <WheelPickerWrapper className="w-full">
                        <WheelPicker
                            options={HOURS}
                            value={hours || "09"}
                            onValueChange={handleHoursChange}
                            infinite
                        />
                        <WheelPicker
                            options={MINUTES}
                            value={minutes || "00"}
                            onValueChange={handleMinutesChange}
                            infinite
                        />
                    </WheelPickerWrapper>
                </div>
            )}
        </div>
    );
}
