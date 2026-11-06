"use client";

import { useEffect, useState } from "react";

/**
 * True while the viewport is narrower than `width` px. False on the server and on the first
 * render, so what depends on it settles one tick later (same as useIsMobile).
 */
export function useMaxWidth(width: number) {
    const [narrower, setNarrower] = useState(false);

    useEffect(() => {
        const query = window.matchMedia(`(max-width: ${width - 1}px)`);
        const update = () => setNarrower(query.matches);
        update();
        query.addEventListener("change", update);
        return () => query.removeEventListener("change", update);
    }, [width]);

    return narrower;
}
