"use client"

import { Minus, Plus } from "lucide-react"
import { useRef } from "react"

import { Button } from "@/features/global/components/button/button"
import type { NumberStepperProps } from "@/features/global/types/number-stepper.types"
import { cn } from "@/features/shadcn/utils/cn"

/**
 * Compact − / number / + control for small whole numbers inside a row or cell
 * (e.g. alert days). The number sits on the lightest surface so it reads as
 * the editable part; the buttons keep the primary color.
 * For a full-size form field use NumberField instead.
 */
function NumberStepper({
    value,
    onValueChange,
    min = 1,
    max = 999,
    "aria-label": ariaLabel,
    decrementLabel,
    incrementLabel,
    onBlur,
    onKeyDown,
    inputRef,
    className,
}: NumberStepperProps) {
    const fallbackRef = useRef<HTMLInputElement>(null)
    const innerRef = inputRef ?? fallbackRef

    const parsed = parseInt(value, 10)
    const isNumber = Number.isFinite(parsed)
    const canDecrement = !isNumber || parsed > min
    const canIncrement = !isNumber || parsed < max

    // The buttons must not blur the input (blur saves in the parent), so focus
    // is returned explicitly after any interaction.
    const keepFocus = () => requestAnimationFrame(() => innerRef.current?.focus())

    function decrement() {
        if (isNumber && parsed > min) onValueChange(String(parsed - 1))
        keepFocus()
    }

    function increment() {
        if (isNumber && parsed < max) onValueChange(String(parsed + 1))
        else if (!isNumber) onValueChange(String(min))
        keepFocus()
    }

    return (
        <div className={cn("inline-flex h-7 items-center overflow-hidden rounded-lg border border-input text-xs shadow-sm", className)}>
            <Button
                size="icon-xs"
                onClick={decrement}
                onMouseDown={(event) => {
                    event.preventDefault()
                    keepFocus()
                }}
                disabled={!canDecrement}
                aria-label={decrementLabel}
                className="h-full w-auto aspect-square rounded-none border-r border-input active:scale-100"
            >
                <Minus size={12} strokeWidth={2} aria-hidden="true" />
            </Button>
            <input
                ref={innerRef}
                type="number"
                min={min}
                max={max}
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                onBlur={onBlur}
                onKeyDown={onKeyDown}
                aria-label={ariaLabel}
                className="w-10 bg-background px-1 text-center font-semibold tabular-nums text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <Button
                size="icon-xs"
                onClick={increment}
                onMouseDown={(event) => {
                    event.preventDefault()
                    keepFocus()
                }}
                disabled={!canIncrement}
                aria-label={incrementLabel}
                className="h-full w-auto aspect-square rounded-none border-l border-input active:scale-100"
            >
                <Plus size={12} strokeWidth={2} aria-hidden="true" />
            </Button>
        </div>
    )
}

export { NumberStepper }
