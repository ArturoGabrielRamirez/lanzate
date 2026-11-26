'use client';

import { Printer, X } from 'lucide-react';
import { useEffect } from 'react';

import type { PrintPageShellProps } from '@/features/sales/types/order-detail.types';

export function PrintPageShell({ children, orderNumber, title }: PrintPageShellProps) {
  useEffect(() => {
    // Small delay so the page renders fully before the print dialog opens
    const id = setTimeout(() => window.print(), 400);
    return () => clearTimeout(id);
  }, []);

  return (
    <>
      {/* Toolbar — hidden when printing */}
      <div className="print:hidden fixed top-0 inset-x-0 z-50 flex items-center justify-between gap-4 bg-white border-b border-black/10 px-4 py-2.5 shadow-sm">
        <span className="text-sm font-medium text-black/60">
          {title ?? `Comprobante #${orderNumber}`}
        </span>
        <div className="flex items-center gap-2">
          {/* Exception: the print page is black and white on purpose, outside the app theme, so it does not use the themed Button */}
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-md bg-black px-3 py-1.5 text-sm font-medium text-white hover:bg-black/80 transition-colors"
          >
            <Printer className="size-3.5" />
            Imprimir / Guardar PDF
          </button>
          {/* Exception: the print page is black and white on purpose, outside the app theme, so it does not use the themed Button */}
          <button
            onClick={() => window.close()}
            className="flex items-center gap-1.5 rounded-md border border-black/20 px-3 py-1.5 text-sm text-black/60 hover:bg-black/5 transition-colors"
          >
            <X className="size-3.5" />
            Cerrar
          </button>
        </div>
      </div>

      {/* Receipt content — add top padding on screen to clear toolbar */}
      <div className="print:pt-0 pt-14">
        {children}
      </div>
    </>
  );
}
