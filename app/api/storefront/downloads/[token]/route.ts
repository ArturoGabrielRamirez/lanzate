/**
 * Digital Download Endpoint (sales-digital-delivery-plan.md, fase 4)
 *
 * POST from the "Descargar" button of the store's download page. Counts the
 * download and answers 303 to the real file link; if it can't be downloaded,
 * 303 back to the download page with the reason (`?error=`), so the buyer
 * always lands on a page that explains it.
 *
 * Only POST counts: mail scanners (Outlook, Gmail) open the links in an email
 * with GET to check them, and that must never spend a download. A GET here
 * just goes back to the page.
 */
import { startDigitalDownloadService } from '@/features/storefront/orders/services/start-digital-download.service'

type DownloadRouteContext = { params: Promise<{ token: string }> }

export async function POST(request: Request, { params }: DownloadRouteContext): Promise<Response> {
  const { token } = await params
  try {
    const result = await startDigitalDownloadService(token)
    if (result.kind === 'redirect') return Response.redirect(result.url, 303)
    if (result.kind === 'not_found') return redirectToPage(request, null, token, 'NOT_FOUND')
    return redirectToPage(request, result.subdomain, token, result.reason)
  } catch (error) {
    console.error('[digital-download]', error instanceof Error ? error.message : error)
    return redirectToPage(request, null, token, 'FAILED')
  }
}

export async function GET(request: Request, { params }: DownloadRouteContext): Promise<Response> {
  const { token } = await params
  return redirectToPage(request, null, token, null)
}

/**
 * Back to the download page on the host the request came from — the store's
 * own subdomain, where the page lives (`/descargas/…` is rewritten there).
 * With the subdomain known it uses the `/s/{subdomain}/…` path, which works on
 * any host; without it, the plain path the proxy rewrites.
 */
function redirectToPage(request: Request, subdomain: string | null, token: string, error: string | null): Response {
  const path = subdomain ? `/s/${subdomain}/descargas/${encodeURIComponent(token)}` : `/descargas/${encodeURIComponent(token)}`
  const url = new URL(path, request.url)
  if (error) url.searchParams.set('error', error)
  return Response.redirect(url.toString(), 303)
}
