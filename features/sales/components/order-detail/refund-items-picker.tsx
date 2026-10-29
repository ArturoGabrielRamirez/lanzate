'use client'

/**
 * RefundItemsPicker
 *
 * The lines of an order the customer gives back, in the refund dialog
 * (sales-full-audit-2026-10-28.md, A1). Same layout as the campaign product
 * picker: one row per product, and products bought in several variants open
 * one row per variant. Ticking a line shows a stepper that starts at the units
 * still unreturned and can't go above them, so a whole line or some of its
 * units can be returned. Fully returned lines are listed but can't be picked.
 */

import { useTranslations } from 'next-intl'

import { Button } from '@/features/global/components/button/button'
import { NumberStepper } from '@/features/global/components/number-stepper/number-stepper'
import { formatCurrency } from '@/features/global/utils/format-currency'
import type { OrderRefundLine, RefundItemsPickerProps, RefundSelection } from '@/features/sales/types/order-detail.types'
import { computeRefundLineAmount } from '@/features/sales/utils/compute-refund-line-amount'
import { getRemainingQuantity } from '@/features/sales/utils/refund-selection'
import { Checkbox } from '@/features/shadcn/components/ui/checkbox'
import { Label } from '@/features/shadcn/components/ui/label'
import { cn } from '@/features/shadcn/utils/cn'

function groupByProduct(lines: OrderRefundLine[]): OrderRefundLine[][] {
  const groups = new Map<string, OrderRefundLine[]>()
  for (const line of lines) {
    const group = groups.get(line.productId)
    if (group) group.push(line)
    else groups.set(line.productId, [line])
  }
  return Array.from(groups.values())
}

export function RefundItemsPicker({ lines, selection, onSelectionChange, currency, disabled = false }: RefundItemsPickerProps) {
  const t = useTranslations('orders.detail.refundItems')

  const pendingLines = lines.filter((line) => getRemainingQuantity(line) > 0)
  const allPicked = pendingLines.length > 0 && pendingLines.every((line) => selection[line.orderItemId] !== undefined)

  function pick(next: RefundSelection, line: OrderRefundLine, picked: boolean) {
    if (picked) next[line.orderItemId] = String(getRemainingQuantity(line))
    else delete next[line.orderItemId]
  }

  function toggleLines(group: OrderRefundLine[], picked: boolean) {
    const next = { ...selection }
    for (const line of group) {
      if (getRemainingQuantity(line) > 0) pick(next, line, picked)
    }
    onSelectionChange(next)
  }

  function setQuantity(line: OrderRefundLine, value: string) {
    onSelectionChange({ ...selection, [line.orderItemId]: value })
  }

  function renderLine(line: OrderRefundLine, title: string, nested: boolean) {
    const remaining = getRemainingQuantity(line)
    const raw = selection[line.orderItemId]
    const isPicked = raw !== undefined
    const parsed = parseInt(raw ?? '', 10)
    const quantity = isPicked && Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), remaining) : remaining
    const value = computeRefundLineAmount(line.lineTotal, line.quantity, quantity)
    const isDone = remaining === 0

    return (
      <div
        key={line.orderItemId}
        className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded px-2 py-1.5', nested && 'pl-8', !isDone && 'hover:bg-muted/60')}
      >
        <Label className={cn('flex min-w-0 flex-1 items-center gap-2 text-sm', isDone ? 'cursor-default opacity-50' : 'cursor-pointer')}>
          <Checkbox
            checked={isPicked}
            disabled={disabled || isDone}
            onCheckedChange={(checked) => toggleLines([line], checked === true)}
          />
          <span className="flex min-w-0 flex-col">
            <span className="truncate">{title}</span>
            <span className="text-xs text-muted-foreground">
              {isDone
                ? t('fullyReturned')
                : line.returnedQuantity > 0
                  ? t('boughtReturned', { quantity: line.quantity, returned: line.returnedQuantity })
                  : t('bought', { quantity: line.quantity })}
            </span>
          </span>
        </Label>

        {isPicked && remaining > 1 && (
          <NumberStepper
            value={raw}
            onValueChange={(next) => setQuantity(line, next)}
            min={1}
            max={remaining}
            aria-label={t('quantityLabel', { name: title })}
            decrementLabel={t('decrease')}
            incrementLabel={t('increase')}
          />
        )}

        {!isDone && (
          <span className={cn('w-24 text-right font-mono text-xs tabular-nums', isPicked ? 'text-foreground' : 'text-muted-foreground')}>
            {formatCurrency(value, 'es-AR', currency)}
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{t('title')}</p>
        {pendingLines.length > 0 && (
          <Button variant="link" size="sm" className="h-auto p-0 text-xs" disabled={disabled} onClick={() => toggleLines(pendingLines, !allPicked)}>
            {allPicked ? t('clearAll') : t('selectAll')}
          </Button>
        )}
      </div>

      <div className="max-h-72 overflow-y-auto rounded-md border border-border py-1">
        {groupByProduct(lines).map((group) => {
          const [first] = group
          if (group.length === 1 && !first.variantLabel) return renderLine(first, first.productName, false)

          const pending = group.filter((line) => getRemainingQuantity(line) > 0)
          const pickedCount = pending.filter((line) => selection[line.orderItemId] !== undefined).length
          const groupChecked = pending.length > 0 && pickedCount === pending.length ? true : pickedCount > 0 ? 'indeterminate' : false

          return (
            <div key={first.productId} className="flex flex-col">
              <Label className={cn('flex items-center gap-2 rounded px-2 py-1.5 text-sm font-medium', pending.length > 0 ? 'cursor-pointer hover:bg-muted/60' : 'cursor-default opacity-50')}>
                <Checkbox
                  checked={groupChecked}
                  disabled={disabled || pending.length === 0}
                  onCheckedChange={() => toggleLines(group, groupChecked !== true)}
                />
                <span className="truncate">{first.productName}</span>
              </Label>
              {group.map((line) => renderLine(line, line.variantLabel ?? line.sku ?? line.productName, true))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
