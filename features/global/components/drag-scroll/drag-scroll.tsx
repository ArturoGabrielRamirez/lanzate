"use client";

import { useRef, useState } from "react";

import type { DragScrollProps } from "@/features/global/types/drag-scroll.types";
import { cn } from "@/features/shadcn/utils/cn";

import type { PointerEvent } from "react";

/**
 * A row that scrolls sideways with the wheel or the scrollbar and also by pressing the mouse and
 * dragging. A touch screen scrolls natively, so only the mouse (main button) drags.
 */
export function DragScroll({ children, className }: DragScrollProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startScroll: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || !rowRef.current) return;
    dragRef.current = { startX: event.clientX, startScroll: rowRef.current.scrollLeft };
    setIsDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !rowRef.current) return;
    rowRef.current.scrollLeft = dragRef.current.startScroll - (event.clientX - dragRef.current.startX);
  };

  const stopDragging = () => {
    dragRef.current = null;
    setIsDragging(false);
  };

  return (
    <div
      ref={rowRef}
      className={cn("select-none", isDragging ? "cursor-grabbing" : "cursor-grab", className)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopDragging}
      onPointerLeave={stopDragging}
      onPointerCancel={stopDragging}
    >
      {children}
    </div>
  );
}
