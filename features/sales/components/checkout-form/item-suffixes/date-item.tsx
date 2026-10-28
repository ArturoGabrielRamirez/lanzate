"use client"

import { Calendar as CalendarIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef, useMemo, useState, useEffect } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

import { Item } from '@/features/global/components/item/item'
import { ShortcutHint } from '@/features/global/components/keyboard-shortcuts/shortcut-hint'
import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { formatScheduledFor, isoToTimeValue, mergeDateAndTime } from '@/features/sales/utils/scheduled-date'
import { Calendar } from '@/features/shadcn/components/ui/calendar'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'
import { Label } from '@/features/shadcn/components/ui/label'

const today = new Date()
today.setHours(0, 0, 0, 0)

export function DateItem() {
  const tCheckout = useTranslations('store.sales.pos.checkout')
  const { values, setValues } = usePosCheckoutContext()
  const isMobile = useIsMobile()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)
  const timeInputRef = useRef<HTMLInputElement>(null)
  const calendarRef = useRef<HTMLDivElement>(null)

  // F (closed) → open the picker
  useHotkeys('f', (e) => { e.preventDefault(); setOpen(true) },
    { enableOnFormTags: false, enabled: !open }, [open])

  // F (open) → return focus to the calendar from anywhere (e.g. from the time input).
  // Priority: selected day → today → first enabled day cell.
  // Nav arrows are excluded: they lack the data-day attribute that CalendarDayButton
  // adds to every day cell, and they only have aria-disabled (not disabled).
  useHotkeys('f', (e) => {
    e.preventDefault()
    const btn = calendarRef.current?.querySelector<HTMLButtonElement>(
      [
        'button[data-selected-single="true"]',
        `button[data-day="${today.toLocaleDateString()}"]:not([disabled])`,
        'button[data-day]:not([disabled])',
      ].join(', ')
    )
    btn?.focus()
  }, { enableOnFormTags: true, enabled: open }, [open])

  // Re-focus the selected day after each selection so the second Enter can close the picker.
  useEffect(() => {
    if (!open || !values.scheduledFor) return
    requestAnimationFrame(() => {
      const btn = calendarRef.current?.querySelector<HTMLButtonElement>('button[data-selected-single="true"]')
      btn?.focus()
    })
  }, [values.scheduledFor, open])

  // H — jump to the Hora input while the date dropdown is open.
  // Global H (help dialog) is already blocked by modalDepth inside checkout.
  useHotkeys('h', (e) => { e.preventDefault(); timeInputRef.current?.focus() },
    { enableOnFormTags: false, enabled: open }, [open])

  // Capture current clock time at the moment the component mounts (= "hora de venta")
  const saleTime = useMemo(() => {
    const now = new Date()
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  }, [])

  const selectedDate = values.scheduledFor ? new Date(values.scheduledFor) : undefined

  const handleDaySelect = (day: Date | undefined) => {
    // react-day-picker v8 sends undefined when pressing Enter on the already-selected day
    // (it tries to deselect). Treat this as "confirm and close".
    if (!day) {
      if (values.scheduledFor) setOpen(false)
      return
    }
    const currentTime = values.scheduledFor ? isoToTimeValue(values.scheduledFor) : saleTime
    setValues({ scheduledFor: mergeDateAndTime(day.toISOString(), currentTime) })
  }

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const base = values.scheduledFor || new Date().toISOString()
    setValues({ scheduledFor: mergeDateAndTime(base, e.target.value) })
  }

  return (
    <Item
      size="sm"
      variant="ghost"
      hover="primary"
      padding="sm"
      rounded="md"
      className='py-1 px-1.5'
      icon={<CalendarIcon size={16} />}
      layout="horizontal"
      label={tCheckout('order.dateLabel')}
      iconVariant='primary'
      description={values.scheduledFor ? formatScheduledFor(values.scheduledFor) : tCheckout('order.today')}
      interactive={isMobile}
      onClick={isMobile ? () => setOpen(true) : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        (hovered || open || isMobile) ? (
          <DropDrawer open={open} onOpenChange={setOpen}>
            <DropDrawerTrigger asChild>
              <SummaryEditButton />
            </DropDrawerTrigger>
            <DropDrawerContent
              className="p-0"
              onOpenAutoFocus={(e) => {
                e.preventDefault()
                // Manually focus the calendar after the DOM is ready
                requestAnimationFrame(() => {
                  const btn = calendarRef.current?.querySelector<HTMLButtonElement>(
                    [
                      'button[data-selected-single="true"]',
                      `button[data-day="${today.toLocaleDateString()}"]:not([disabled])`,
                      'button[data-day]:not([disabled])',
                    ].join(', ')
                  )
                  btn?.focus()
                })
              }}
              onCloseAutoFocus={(e) => {
                // The trigger (SummaryEditButton) unmounts when hovered=false and open=false,
                // so Radix's default focus-return would fall through to the next focusable
                // element in the dialog (the M mode button). Prevent that.
                e.preventDefault()
              }}
            >
              <div className="flex flex-col items-center gap-3 p-3">
                <div ref={calendarRef}>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={handleDaySelect}
                    disabled={(date) => date < today}
                  />
                </div>
                <div className="flex w-full items-center gap-2 border-t pt-3 px-1">
                  <CalendarIcon size={14} className="text-muted-foreground shrink-0" />
                  <Label htmlFor="checkoutScheduledTime" className="text-xs text-muted-foreground uppercase tracking-widest shrink-0 font-mono">
                    {tCheckout('order.timeLabel')}
                  </Label>
                  <input
                    id="checkoutScheduledTime"
                    ref={timeInputRef}
                    type="time"
                    value={values.scheduledFor ? isoToTimeValue(values.scheduledFor) : saleTime}
                    onChange={handleTimeChange}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); setOpen(false) }
                    }}
                    className="flex-1 bg-transparent text-sm text-foreground outline-none border-b border-border focus:border-foreground transition-colors py-0.5"
                  />
                  <ShortcutHint keys={['H']} size="sm" force />
                </div>
              </div>
            </DropDrawerContent>
          </DropDrawer>
        ) : (
          <ShortcutHint keys={['F']} size="sm" />
        )
      }
    />
  )
}
