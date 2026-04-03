export function formatScheduledFor(isoString: string): string {
  const date = new Date(isoString)
  return (
    date.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
    }) +
    ' · ' +
    date.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    })
  )
}

export function isoToTimeValue(isoString: string): string {
  if (!isoString) return '00:00'
  const date = new Date(isoString)
  const h = String(date.getHours()).padStart(2, '0')
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

export function mergeDateAndTime(dateISO: string, timeValue: string): string {
  const base = dateISO ? new Date(dateISO) : new Date()
  const [h, m] = timeValue.split(':').map(Number)
  base.setHours(h ?? 0, m ?? 0, 0, 0)
  return base.toISOString()
}
