/**
 * StorefrontOrderCard
 *
 * Displays a single buyer order in the my-orders list.
 * Shows: padded order number, formatted date, total with currency,
 * lifecycle status badge, "Ver pedido" link, and an optional WhatsApp button.
 *
 * WhatsApp URL construction replicates the pattern from order-tracking-client.tsx:
 * strip non-digits from phone, pad order number, encodeURIComponent for message.
 *
 * This is a server component — no client-side state needed.
 */

import { Badge } from '@/features/shadcn/components/ui/badge'
import { Button } from '@/features/shadcn/components/ui/button'
import { Card, CardContent } from '@/features/shadcn/components/ui/card'
import type { StorefrontOrderCardProps } from '@/features/storefront/types/buyer-orders.types'
import { Link } from '@/i18n/navigation'

export function StorefrontOrderCard({ order, subdomain }: StorefrontOrderCardProps) {
  const orderNumber = order.saleNumber.toString().padStart(4, '0')

  const formattedDate = new Date(order.createdAt).toLocaleDateString('es-AR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  const formattedTotal = `${order.currency} $${order.total.toFixed(2)}`

  // Build WhatsApp URL — replicating the pattern from order-tracking-client.tsx
  const whatsappUrl = order.branch.phone
    ? (() => {
        const phone = order.branch.phone.replace(/\D/g, '')
        const message = `Hola, consulto por mi pedido #${orderNumber} — ${formattedTotal}`
        return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
      })()
    : null

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          {/* Order info */}
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">Pedido #{orderNumber}</span>
              <Badge variant="secondary">{order.lifecycleStatus}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{formattedDate}</p>
            <p className="text-sm font-medium">{formattedTotal}</p>
            <p className="text-xs text-muted-foreground">{order.branch.name}</p>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
            {/* WhatsApp contact — only shown when the branch has a phone number */}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-green-500/40 bg-green-500/5 px-3 py-1.5 text-xs font-medium text-green-700 transition-colors hover:bg-green-500/10 dark:text-green-400"
              >
                <WhatsAppIcon className="h-3.5 w-3.5" />
                Contactar
              </a>
            )}

            {/* Ver pedido */}
            <Button asChild variant="outline" size="sm">
              <Link href={`/s/${subdomain}/orders/${order.id}`}>
                Ver pedido
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ── WhatsAppIcon ──────────────────────────────────────────────────────────────

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  )
}
