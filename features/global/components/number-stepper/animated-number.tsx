"use client"

import { AnimatePresence, motion } from "motion/react"
import { useState } from "react"

import { useReducedMotion } from "@/features/global/hooks/use-reduced-motion"
import { cn } from "@/features/shadcn/utils/cn"

interface AnimatedNumberProps {
    /** What is shown; a change plays the flip. A value that is not a number flips the same way as a rise. */
    value: string
    className?: string
}

/**
 * Odometer-style flip for a number: the outgoing digit keeps rotating the way it came in
 * (rotateX) while the new one rolls in from the opposite face; the direction follows whether the
 * number grew or shrank. `transformPerspective` is set on the element (Framer's equivalent of a
 * `perspective` ancestor) so the rotation reads as 3D. With reduced motion it only fades.
 */
function AnimatedNumber({ value, className }: AnimatedNumberProps) {
    const prefersReducedMotion = useReducedMotion()
    // Compared while rendering (React's way of deriving state from a change), so an equal value
    // never re-keys and nothing plays when nothing changed
    const [previous, setPrevious] = useState(value)
    const [direction, setDirection] = useState(1)
    if (value !== previous) {
        const next = parseFloat(value)
        const before = parseFloat(previous)
        setDirection(Number.isFinite(next) && Number.isFinite(before) && next < before ? -1 : 1)
        setPrevious(value)
    }

    return (
        <span aria-hidden="true" className={cn("relative block overflow-hidden", className)}>
            <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                    key={value}
                    initial={prefersReducedMotion ? false : { rotateX: direction * 90, opacity: 0 }}
                    animate={{ rotateX: 0, opacity: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { rotateX: direction * -90, opacity: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: "easeOut" }}
                    style={{ transformPerspective: 240 }}
                    className="absolute inset-0 flex items-center justify-center"
                >
                    {value}
                </motion.span>
            </AnimatePresence>
        </span>
    )
}

export { AnimatedNumber }
