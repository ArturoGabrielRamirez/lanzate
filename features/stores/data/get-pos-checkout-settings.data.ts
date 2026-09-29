import type { PosCheckoutSettingsRow } from '@/features/stores/types/pos-settings.types'
import { prisma } from '@/lib/prisma'

import type { Prisma } from '@prisma/client'

const SELECT = {
  id: true,
  storeId: true,
  defaultCheckoutMode: true,
  depositDefaultPercent: true,
  quoteDefaultExpirationDays: true,
  defaultFulfillmentType: true,
} as const

type RawRow = Prisma.StorePosSettingsGetPayload<{ select: typeof SELECT }>

function formatRow(row: RawRow): PosCheckoutSettingsRow {
  return { ...row, depositDefaultPercent: row.depositDefaultPercent.toNumber() }
}

export async function getPosCheckoutSettingsData(storeId: string): Promise<PosCheckoutSettingsRow> {
  try {
    const settings = await prisma.storePosSettings.upsert({
      where: { storeId },
      create: { storeId },
      update: {},
      select: SELECT,
    })
    return formatRow(settings)
  } catch {
    // P2002: concurrent request already created the row — read it back
    const existing = await prisma.storePosSettings.findUnique({ where: { storeId }, select: SELECT })
    if (!existing) throw new Error(`Failed to get or create POS checkout settings for store ${storeId}`)
    return formatRow(existing)
  }
}
