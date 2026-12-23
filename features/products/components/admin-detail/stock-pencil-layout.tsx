import type { StockPencilLayoutProps } from "@/features/products/types/stock-pencil-layout.types";

/**
 * A stock value with its pencil. `inline` puts the pencil right next to the value (header, phone);
 * `start` puts the pencil before the value (the detail rows, whose values end at the same edge);
 * `end` keeps the value centered under its column header and pins the pencil to the right edge of
 * the cell, so the pencils of a column line up whatever the width of each value ("Sin stock",
 * "20 uds.", "Ilimitado"), like the ones of the price column.
 */
export function StockPencilLayout({ align = "inline", pencil, children }: StockPencilLayoutProps) {
  if (align === "end") {
    return (
      <span className="relative flex w-full items-center justify-center">
        {children}
        <span className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center">{pencil}</span>
      </span>
    );
  }

  if (align === "start") {
    return (
      <span className="inline-flex items-center gap-1">
        {pencil}
        {children}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1">
      {children}
      {pencil}
    </span>
  );
}
