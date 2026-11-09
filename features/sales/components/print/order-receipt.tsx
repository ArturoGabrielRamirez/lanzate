import Image from 'next/image';
import { Fragment } from 'react';

import { TotalRow } from '@/features/sales/components/print/total-row';
import { PAYMENT_METHOD_LABEL } from '@/features/sales/constants/payment-methods';
import type { OrderReceiptProps } from '@/features/sales/types/order-detail.types';
import { getLineCampaigns } from '@/features/sales/utils/line-campaigns';
import { getCashChange, getCashTendered } from '@/features/sales/utils/payment-metadata.utils';
import { fmtReceiptAmount as fmt, fmtReceiptDate } from '@/features/sales/utils/receipt-format';
import { buildReceiptLines } from '@/features/sales/utils/receipt-lines';

export function OrderReceipt({ order, store }: OrderReceiptProps) {
  const placedDate = fmtReceiptDate(order.placedAt ?? order.createdAt);

  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
  // Picked up at another branch than the one that charged (M3)
  const pickupFulfillment = order.fulfillments.find((f) => f.type === 'PICKUP');
  const pickupBranch =
    pickupFulfillment?.branch && pickupFulfillment.branch.id !== order.branch?.id ? pickupFulfillment.branch : null;

  // Each line at list price with its discount (and campaign) below, so the lines
  // add up to the subtotal and the totals block closes the account.
  const receipt = buildReceiptLines(order, getLineCampaigns(order.events));
  if (!receipt.isConsistent && process.env.NODE_ENV !== 'production') {
    console.warn('[OrderReceipt] Order totals do not add up (legacy data?)', order.id);
  }
  const itemById = new Map(order.items.map((item) => [item.id, item]));

  const capturedPayments = order.payments.filter(
    (p) => p.status === 'CAPTURED' || p.status === 'AUTHORIZED',
  );

  return (
    <div className="receipt-root relative font-sans text-[13px] text-black bg-white max-w-200 mx-auto p-8 print:p-0 print:max-w-none overflow-hidden">

      {/* ── WATERMARK ──────────────────────────────────────── */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/lanzate-icon-watermark-black.svg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 opacity-[0.07]"
      />

      {/* ── HEADER ─────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 pb-5 border-b border-black/20">
        <div className="flex items-center gap-3">
          {store.logoUrl && (
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded">
              <Image
                src={store.logoUrl}
                alt={store.name}
                fill
                className="object-contain"
                sizes="48px"
              />
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold leading-tight">{store.name}</h1>
            {store.description && (
              <p className="text-[11px] text-black/50 mt-0.5">{store.description}</p>
            )}
            {order.branch && (
              <p className="text-[11px] text-black/50">{order.branch.name}</p>
            )}
            {pickupBranch && (
              <p className="text-[11px] font-semibold mt-0.5">Retira en: {pickupBranch.name}</p>
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[11px] uppercase tracking-wider text-black/40 font-medium">
            Comprobante de Venta
          </p>
          <p className="text-2xl font-bold font-mono mt-0.5">#{order.saleNumber}</p>
          <p className="text-[11px] text-black/50 mt-1">{placedDate}</p>
        </div>
      </div>

      {/* ── CUSTOMER ───────────────────────────────────────── */}
      {(order.customerName || order.customerEmail || order.customerPhone) && (
        <div className="py-4 border-b border-black/10">
          <p className="text-[10px] uppercase tracking-wider text-black/40 font-semibold mb-1">
            Cliente
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-0.5">
            {order.customerName && (
              <span className="font-medium">{order.customerName}</span>
            )}
            {order.customerEmail && (
              <span className="text-black/60">{order.customerEmail}</span>
            )}
            {order.customerPhone && (
              <span className="text-black/60">{order.customerPhone}</span>
            )}
          </div>
        </div>
      )}

      {/* ── ITEMS TABLE ────────────────────────────────────── */}
      <div className="py-4">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-black/20">
              <th className="pb-2 font-semibold text-[11px] uppercase tracking-wider text-black/40">
                Producto
              </th>
              <th className="pb-2 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right w-12">
                Cant.
              </th>
              <th className="pb-2 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right w-28">
                P. Unit.
              </th>
              <th className="pb-2 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right w-28">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {receipt.lines.map((line) => {
              const item = itemById.get(line.id)!;
              return (
                <Fragment key={line.id}>
                  <tr className={line.lineDiscount > 0 ? '' : 'border-b border-black/5'}>
                    <td className="py-2.5 pr-2">
                      <span className="font-medium">{item.productNameSnapshot}</span>
                      {item.variantSkuSnapshot && (
                        <span className="ml-1.5 text-black/40 text-[11px]">
                          — {item.variantSkuSnapshot}
                        </span>
                      )}
                      {/* Digital product: it's not handed over here (sales-digital-delivery-plan.md, fase 6) */}
                      {item.isDigitalSnapshot && (
                        <span className="block text-black/50 text-[11px]">
                          {order.customerEmail ? `Descarga por email a ${order.customerEmail}` : 'Descarga por email'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-mono">{line.quantity}</td>
                    <td className="py-2.5 text-right font-mono">
                      {fmt(line.unitPrice, order.currency)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-medium">
                      {fmt(line.lineGross, order.currency)}
                    </td>
                  </tr>
                  {line.lineDiscount > 0 && (
                    <tr className="border-b border-black/5">
                      <td colSpan={3} className="pb-2.5 pl-3 text-[11px] text-black/50">
                        Descuento{line.campaignName ? ` · ${line.campaignName}` : ''}
                      </td>
                      <td className="pb-2.5 text-right font-mono text-[12px] text-black/60">
                        - {fmt(line.lineDiscount, order.currency)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} className="pt-2 text-right text-black/40 text-[11px] pr-2">
                {totalQty} {totalQty === 1 ? 'artículo' : 'artículos'}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* ── TOTALS ─────────────────────────────────────────── */}
      <div className="flex justify-end pb-5 border-b border-black/20">
        <div className="w-56 flex flex-col gap-1.5">
          <TotalRow label="Subtotal" value={fmt(order.subtotal, order.currency)} />
          {order.discountTotal > 0 && (
            <TotalRow
              label="Descuento"
              value={`- ${fmt(order.discountTotal, order.currency)}`}
              className="text-red-600"
            />
          )}
          {order.taxTotal > 0 && (
            <TotalRow label="Impuestos" value={fmt(order.taxTotal, order.currency)} />
          )}
          {order.shippingTotal > 0 && (
            <TotalRow label="Envío" value={fmt(order.shippingTotal, order.currency)} />
          )}
          {/* Payment-method surcharge (point 14) */}
          {order.surchargeTotal > 0 && (
            <TotalRow label="Recargo" value={fmt(order.surchargeTotal, order.currency)} />
          )}
          <div className="flex justify-between items-center pt-1.5 mt-1 border-t border-black/20">
            <span className="font-bold text-[15px]">TOTAL</span>
            <span className="font-bold font-mono text-[15px]">
              {fmt(order.total, order.currency)}
            </span>
          </div>
        </div>
      </div>

      {/* ── PAYMENTS ───────────────────────────────────────── */}
      {capturedPayments.length > 0 && (
        <div className="py-4 border-b border-black/10">
          <p className="text-[10px] uppercase tracking-wider text-black/40 font-semibold mb-2">
            Pagado con
          </p>
          <div className="flex flex-col gap-1.5">
            {capturedPayments.map((payment) => {
              const paidDate = payment.paidAt ? fmtReceiptDate(payment.paidAt) : null;
              const tendered = payment.method === 'CASH' ? getCashTendered(payment.metadata) : undefined;
              return (
                <div key={payment.id} className="flex justify-between items-start text-[12px]">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-black/80 font-medium">
                      {payment.methodLabel ?? PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
                    </span>
                    {paidDate && (
                      <span className="text-black/40 text-[11px] font-mono">{paidDate}</span>
                    )}
                    {tendered !== undefined && (
                      <span className="text-black/40 text-[11px]">
                        Recibido {fmt(tendered, order.currency)}
                      </span>
                    )}
                    {payment.surchargeAmount > 0 && (
                      <span className="text-black/40 text-[11px]">
                        Incluye recargo {fmt(payment.surchargeAmount, order.currency)}
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-medium tabular-nums">
                    {fmt(payment.amount, order.currency)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Change / Vuelto */}
          {(() => {
            const change = getCashChange(capturedPayments, order.total);
            if (change > 0) {
              return (
                <div className="flex justify-between text-[12px] mt-2 pt-2 border-t border-dashed border-black/15">
                  <span className="text-black/50">Vuelto</span>
                  <span className="font-mono font-medium text-black/70">
                    {fmt(change, order.currency)}
                  </span>
                </div>
              );
            }
            return null;
          })()}
        </div>
      )}

      {/* ── NOTES ──────────────────────────────────────────── */}
      {order.notes && (
        <div className="py-3 border-b border-black/10">
          <p className="text-[10px] uppercase tracking-wider text-black/40 font-semibold mb-1">
            Nota
          </p>
          <p className="text-[12px] text-black/70">{order.notes}</p>
        </div>
      )}

      {/* ── FOOTER ─────────────────────────────────────────── */}
      <div className="pt-5 text-center text-[11px] text-black/30">
        <p>¡Gracias por tu compra!</p>
      </div>
    </div>
  );
}
