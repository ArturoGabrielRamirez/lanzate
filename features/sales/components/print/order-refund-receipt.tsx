import Image from 'next/image';

import { TotalRow } from '@/features/sales/components/print/total-row';
import { PAYMENT_METHOD_LABEL } from '@/features/sales/constants/payment-methods';
import type { OrderRefundReceiptProps } from '@/features/sales/types/order-detail.types';
import { getMetaString } from '@/features/sales/utils/payment-metadata.utils';
import { fmtReceiptAmount as fmt, fmtReceiptDate } from '@/features/sales/utils/receipt-format';

export function OrderRefundReceipt({ order, store }: OrderRefundReceiptProps) {
  // order.refunds, not payments' refunds: a refund recorded by hand has no
  // payment attached and would otherwise be missing from the total
  const succeededRefunds = order.refunds.filter((r) => r.status === 'SUCCEEDED');

  const lastRefund = succeededRefunds[succeededRefunds.length - 1];
  const refundedAt = lastRefund?.processedAt ? fmtReceiptDate(lastRefund.processedAt) : null;

  const totalRefunded = succeededRefunds.reduce((sum, r) => sum + r.amount, 0);

  // What the customer gave back, per line, across every refund (audit A1).
  // Refunds from before that was recorded fall back to the sale's lines.
  const returnedByItem = new Map<string, { quantity: number; amount: number }>();
  for (const refundItem of succeededRefunds.flatMap((r) => r.items)) {
    const entry = returnedByItem.get(refundItem.orderItemId) ?? { quantity: 0, amount: 0 };
    entry.quantity += refundItem.quantity;
    entry.amount += refundItem.amount;
    returnedByItem.set(refundItem.orderItemId, entry);
  }
  const returnedLines =
    returnedByItem.size > 0
      ? order.items
          .filter((item) => returnedByItem.has(item.id))
          .map((item) => ({ item, ...returnedByItem.get(item.id)! }))
      : order.items.map((item) => ({ item, quantity: item.quantity, amount: item.lineTotal }));

  const itemsRestocked = succeededRefunds.some(
    (r) => r.items.some((i) => i.returnToStock) || getMetaString(r.metadata, 'source') !== undefined,
  );

  const mpRefundId = succeededRefunds
    .map((r) => getMetaString(r.metadata, 'mpRefundId'))
    .find(Boolean);

  const reason = [...succeededRefunds].reverse().map((r) => r.reason).find(Boolean);

  const refundedPayments = order.payments.filter((p) =>
    p.refunds.some((r) => r.status === 'SUCCEEDED'),
  );

  const placedDate = fmtReceiptDate(order.placedAt ?? order.createdAt);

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
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[11px] uppercase tracking-wider text-black/40 font-medium">
            Comprobante de Devolución
          </p>
          <p className="text-2xl font-bold font-mono mt-0.5">#{order.saleNumber}</p>
          {refundedAt && (
            <p className="text-[11px] text-black/50 mt-1">{refundedAt}</p>
          )}
        </div>
      </div>

      {/* ── ORDEN ORIGINAL ─────────────────────────────────── */}
      <div className="py-4 border-b border-black/10">
        <p className="text-[10px] uppercase tracking-wider text-black/40 font-semibold mb-1">
          Venta original
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-0.5 text-[12px]">
          <span className="text-black/70">
            Fecha: <span className="font-mono">{placedDate}</span>
          </span>
          <span className="text-black/70">
            Total abonado:{' '}
            <span className="font-mono font-medium">{fmt(order.total, order.currency)}</span>
          </span>
        </div>
      </div>

      {/* ── CLIENTE ────────────────────────────────────────── */}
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

      {/* ── ARTÍCULOS DEVUELTOS ─────────────────────────────── */}
      <div className="py-4">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-black/20">
              <th className="pb-2 font-semibold text-[11px] uppercase tracking-wider text-black/40">
                Producto devuelto
              </th>
              <th className="pb-2 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right w-12">
                Cant.
              </th>
              <th className="pb-2 font-semibold text-[11px] uppercase tracking-wider text-black/40 text-right w-28">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {returnedLines.map(({ item, quantity, amount }) => (
              <tr key={item.id} className="border-b border-black/5">
                <td className="py-2.5 pr-2">
                  <span className="font-medium">{item.productNameSnapshot}</span>
                  {item.variantSkuSnapshot && (
                    <span className="ml-1.5 text-black/40 text-[11px]">
                      — {item.variantSkuSnapshot}
                    </span>
                  )}
                </td>
                <td className="py-2.5 text-right font-mono">{quantity}</td>
                <td className="py-2.5 text-right font-mono font-medium">
                  {fmt(amount, order.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── TOTALES ─────────────────────────────────────────── */}
      <div className="flex justify-end pb-5 border-b border-black/20">
        <div className="w-56 flex flex-col gap-1.5">
          <TotalRow label="Total venta" value={fmt(order.total, order.currency)} />
          <div className="flex justify-between items-center pt-1.5 mt-1 border-t border-black/20">
            <span className="font-bold text-[15px]">REEMBOLSO</span>
            <span className="font-bold font-mono text-[15px]">
              {fmt(totalRefunded, order.currency)}
            </span>
          </div>
        </div>
      </div>

      {/* ── DETALLE DEL REEMBOLSO ───────────────────────────── */}
      <div className="py-4 border-b border-black/10">
        <p className="text-[10px] uppercase tracking-wider text-black/40 font-semibold mb-2">
          Detalle del reembolso
        </p>
        <div className="flex flex-col gap-1.5 text-[12px]">
          {refundedPayments.length > 0 && (
            <div className="flex gap-2">
              <span className="text-black/50 shrink-0">Medio de pago:</span>
              <span className="text-black/80">
                {refundedPayments
                  .map((p) => p.methodLabel ?? PAYMENT_METHOD_LABEL[p.method] ?? p.method)
                  .join(', ')}
              </span>
            </div>
          )}
          {reason && (
            <div className="flex gap-2">
              <span className="text-black/50 shrink-0">Motivo:</span>
              <span className="text-black/80">{reason}</span>
            </div>
          )}
          {mpRefundId && (
            <div className="flex gap-2">
              <span className="text-black/50 shrink-0">N° operación MP:</span>
              <span className="font-mono text-black/80">{mpRefundId}</span>
            </div>
          )}
          {itemsRestocked && (
            <div className="flex gap-2">
              <span className="text-black/50 shrink-0">Stock:</span>
              <span className="text-black/80">Artículos reintegrados al inventario</span>
            </div>
          )}
        </div>
      </div>

      {/* ── FOOTER ─────────────────────────────────────────── */}
      <div className="pt-5 text-center text-[11px] text-black/30">
        <p>Gracias por confiar en nosotros.</p>
      </div>
    </div>
  );
}
