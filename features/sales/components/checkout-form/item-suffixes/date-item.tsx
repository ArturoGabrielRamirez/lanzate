"use client"

import { Calendar as CalendarIcon } from 'lucide-react'
import { useState } from 'react'

import { Item } from '@/features/global/components/item/item'
import { Typography } from '@/features/global/components/typography/typography/typography'
import { SummaryEditButton } from '@/features/sales/components/checkout-form/item-suffixes/summary-edit-button'
import { usePosCheckoutContext } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { formatScheduledFor, isoToTimeValue, mergeDateAndTime } from '@/features/sales/utils/scheduled-date'
import { Calendar } from '@/features/shadcn/components/ui/calendar'
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer'

const today = new Date()
today.setHours(0, 0, 0, 0)

export function DateItem() {
  const { values, setValues } = usePosCheckoutContext()
  const [hovered, setHovered] = useState(false)
  const [open, setOpen] = useState(false)

  const selectedDate = values.scheduledFor ? new Date(values.scheduledFor) : undefined

  const handleDaySelect = (day: Date | undefined) => {
    if (!day) return
    const currentTime = values.scheduledFor ? isoToTimeValue(values.scheduledFor) : '00:00'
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
      icon={<CalendarIcon size={16} />}
      layout="horizontal"
      label="Fecha"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      suffix={
        <div className="flex items-center gap-2">
          <Typography variant="muted">
            {values.scheduledFor ? formatScheduledFor(values.scheduledFor) : 'Hoy'}
          </Typography>
          {(hovered || open) && (
            <DropDrawer open={open} onOpenChange={setOpen}>
              <DropDrawerTrigger asChild>
                <SummaryEditButton />
              </DropDrawerTrigger>
              <DropDrawerContent className="p-0">
                <div className="flex flex-col items-center gap-3 p-3">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={handleDaySelect}
                    disabled={(date) => date < today}
                  />
                  <div className="flex w-full items-center gap-2 border-t pt-3 px-1">
                    <CalendarIcon size={14} className="text-muted-foreground shrink-0" />
                    <label className="text-xs text-muted-foreground uppercase tracking-widest shrink-0">
                      Hora
                    </label>
                    <input
                      type="time"
                      value={isoToTimeValue(values.scheduledFor)}
                      onChange={handleTimeChange}
                      className="flex-1 bg-transparent text-sm text-foreground outline-none border-b border-border focus:border-foreground transition-colors py-0.5"
                    />
                  </div>
                </div>
              </DropDrawerContent>
            </DropDrawer>
          )}
        </div>
      }
    />
  )
}
