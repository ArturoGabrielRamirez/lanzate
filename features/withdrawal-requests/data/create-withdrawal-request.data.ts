import { Prisma } from '@prisma/client'

import type { CreateWithdrawalRequestDataInput } from '@/features/withdrawal-requests/types/withdrawal-request.types'
import { prisma } from '@/lib/prisma'


/** Inserts the request. Returns null when the code already exists (the service tries another one). */
export async function createWithdrawalRequestData(input: CreateWithdrawalRequestDataInput): Promise<{ id: string } | null> {
  try {
    return await prisma.withdrawalRequest.create({ data: input, select: { id: true } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null
    throw error
  }
}
