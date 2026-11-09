import type { ResolvedDigitalFile } from '@/features/products/types/digital-file.types'

import type { DigitalStatus } from '@prisma/client'


/** Why a download permit can't be used right now (sales-digital-delivery-plan.md, fase 4). */
export type DigitalDownloadBlock = 'REVOKED' | 'LIMIT_REACHED' | 'NOT_AVAILABLE' | 'NO_FILE'

/** A download permit as the download page and route read it. */
export interface DigitalDownloadGrantView {
  id: string
  downloadLimit: number | null
  downloadCount: number
  revokedAt: Date | null
  digitalStatus: DigitalStatus | null
  productName: string
  variantName: string | null
  /** null when the store hasn't uploaded a link for this product. */
  file: ResolvedDigitalFile | null
  store: { name: string; subdomain: string }
  saleNumber: number
}

/** What the download route does with a click on "Descargar". */
export type StartDigitalDownloadResult =
  | { kind: 'redirect'; url: string }
  | { kind: 'blocked'; reason: DigitalDownloadBlock; subdomain: string }
  | { kind: 'not_found' }

/** What the download page shows — never the real file link. */
export interface DigitalDownloadPageView {
  productName: string
  fileName: string | null
  /** null = no limit */
  downloadsLeft: number | null
  block: DigitalDownloadBlock | null
  storeName: string
  orderNumber: string
}

export type DigitalDownloadPageParams = {
  locale: string
  subdomain: string
  token: string
}

export type DigitalDownloadPageSearchParams = {
  /** Why the last click didn't download (set by the download route). */
  error?: string
}
