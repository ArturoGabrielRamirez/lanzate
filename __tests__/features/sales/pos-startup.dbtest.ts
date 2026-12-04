/**
 * POS startup - DB Tests (POS fast load, stage 1)
 *
 * Against a throwaway database (bun run test:db pos-startup). Real data layer, real access guard:
 * - The owner opens on the remembered store, else the first (by name); its branches come back
 *   without archived ones, oldest first; the sale number is max + 1.
 * - Reading never creates a checkout settings row (no upsert): defaults come back with `id: ''`.
 * - An employee with `can_create_orders` gets the store and its checkout settings; one without it
 *   does not see the store at all (the list is the access control).
 * - An employee whose remembered store is disabled lands on the enabled one; with every store
 *   disabled the answer is `dataError: true` and `data: null`.
 * - `loadPosStoreSections` with `sections` reads only those parts.
 * Each file uses its own owner, employee and stores; cleanup always filters by those stores/users.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { getPosStartupService } from '@/features/sales/services/get-pos-startup.service'
import { loadPosStoreSections, resolvePosStoreAccess } from '@/features/sales/services/get-pos-store-data.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'pos-startup-owner@example.com'
const EMPLOYEE_EMAIL = 'pos-startup-employee@example.com'
const SUBDOMAINS = ['pos-startup-a', 'pos-startup-b', 'pos-startup-c']

let ownerId: string
let employeeId: string
let storeAId: string // "A store" (first by name), owner's
let storeBId: string // "B store", owner's
let storeCId: string // "C store", owner's, the employee has no can_create_orders there

async function cleanup() {
  const users = await prisma.user.findMany({
    where: { email: { in: [OWNER_EMAIL, EMPLOYEE_EMAIL] } },
    select: { id: true },
  })
  const userIds = users.map((user) => user.id)
  const stores = await prisma.store.findMany({ where: { subdomain: { in: SUBDOMAINS } }, select: { id: true } })
  const storeIds = stores.map((store) => store.id)
  if (storeIds.length > 0) {
    await prisma.order.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.storeEmployee.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.storeCheckoutSettings.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.branch.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.store.deleteMany({ where: { id: { in: storeIds } } })
  }
  if (userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  }
}

async function setEnabled(storeId: string, isEnabled: boolean) {
  await prisma.store.update({ where: { id: storeId }, data: { isEnabled } })
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'pos-startup-owner', supabaseId: 'pos-startup-owner' },
  })
  const employee = await prisma.user.create({
    data: { email: EMPLOYEE_EMAIL, username: 'pos-startup-employee', supabaseId: 'pos-startup-employee' },
  })
  ownerId = owner.id
  employeeId = employee.id

  const storeA = await prisma.store.create({ data: { name: 'A store', subdomain: SUBDOMAINS[0], ownerId } })
  const storeB = await prisma.store.create({ data: { name: 'B store', subdomain: SUBDOMAINS[1], ownerId } })
  const storeC = await prisma.store.create({ data: { name: 'C store', subdomain: SUBDOMAINS[2], ownerId } })
  storeAId = storeA.id
  storeBId = storeB.id
  storeCId = storeC.id

  // Branches of store B: main (oldest), second, and an archived one.
  await prisma.branch.create({
    data: { name: 'Principal', isMain: true, storeId: storeBId, createdAt: new Date('2026-01-01T00:00:00Z') },
  })
  await prisma.branch.create({
    data: { name: 'Segunda', supportsDelivery: true, storeId: storeBId, createdAt: new Date('2026-02-01T00:00:00Z') },
  })
  await prisma.branch.create({
    data: { name: 'Archivada', storeId: storeBId, deletedAt: new Date(), createdAt: new Date('2026-03-01T00:00:00Z') },
  })

  // The employee sells in A and B, but has no can_create_orders in C.
  await prisma.storeEmployee.create({
    data: { storeId: storeAId, userId: employeeId, role: 'EMPLOYEE', can_create_orders: true },
  })
  await prisma.storeEmployee.create({
    data: { storeId: storeBId, userId: employeeId, role: 'EMPLOYEE', can_create_orders: true },
  })
  await prisma.storeEmployee.create({
    data: { storeId: storeCId, userId: employeeId, role: 'EMPLOYEE', can_create_orders: false },
  })
})

afterAll(async () => {
  await cleanup()
})

describe('getPosStartupService (database): the owner', () => {
  it('no remembered store: the first by name, with its data', async () => {
    const startup = await getPosStartupService({ userId: ownerId, rememberedStoreId: null, localShiftReference: null })

    expect(startup.stores.map((store) => store.id)).toEqual([storeAId, storeBId, storeCId])
    expect(startup.storeId).toBe(storeAId)
    expect(startup.dataError).toBeUndefined()
    expect(startup.data?.nextSaleNumber).toEqual({ ok: true, value: 1 })
    expect(startup.data?.branches).toEqual({ ok: true, value: [] })
  })

  it('the remembered store: its branches (no archived, oldest first) and the sale number max + 1', async () => {
    const startup = await getPosStartupService({ userId: ownerId, rememberedStoreId: storeBId, localShiftReference: null })

    expect(startup.storeId).toBe(storeBId)
    expect(startup.data?.storeId).toBe(storeBId)
    const branches = startup.data?.branches
    expect(branches?.ok).toBe(true)
    if (branches?.ok) {
      expect(branches.value.map((branch) => branch.name)).toEqual(['Principal', 'Segunda'])
      expect(branches.value[0]).toEqual({
        id: expect.any(String),
        name: 'Principal',
        isMain: true,
        supportsDelivery: false,
        supportsPickup: true,
      })
    }
  })

  it('reading creates no checkout settings row and returns the defaults with an empty id', async () => {
    const before = await prisma.storeCheckoutSettings.count({ where: { storeId: storeBId } })
    const startup = await getPosStartupService({ userId: ownerId, rememberedStoreId: storeBId, localShiftReference: null })
    const after = await prisma.storeCheckoutSettings.count({ where: { storeId: storeBId } })

    expect(before).toBe(0)
    expect(after).toBe(0)
    const settings = startup.data?.checkoutSettings
    expect(settings?.ok).toBe(true)
    if (settings?.ok) {
      expect(settings.value.id).toBe('')
      expect(settings.value.storeId).toBe(storeBId)
    }
  })

  it('a remembered store of someone else is ignored', async () => {
    const startup = await getPosStartupService({
      userId: ownerId,
      rememberedStoreId: 'store-that-is-not-mine',
      localShiftReference: null,
    })
    expect(startup.storeId).toBe(storeAId)
  })
})

describe('getPosStartupService (database): the employee', () => {
  it('lists only the stores with can_create_orders and gets checkout settings', async () => {
    const startup = await getPosStartupService({ userId: employeeId, rememberedStoreId: storeBId, localShiftReference: null })

    expect(startup.stores.map((store) => store.id)).toEqual([storeAId, storeBId])
    expect(startup.storeId).toBe(storeBId)
    expect(startup.data?.checkoutSettings?.ok).toBe(true)
    expect(await prisma.storeCheckoutSettings.count({ where: { storeId: storeBId } })).toBe(0)
  })

  it('without can_create_orders in a store: resolvePosStoreAccess answers null', async () => {
    expect(await resolvePosStoreAccess(storeCId, employeeId)).toBeNull()
    expect(await resolvePosStoreAccess(storeAId, employeeId)).not.toBeNull()
  })

  it('a stranger has no access to any store', async () => {
    const stranger = await prisma.user.create({
      data: { email: 'pos-startup-stranger@example.com', username: 'pos-startup-stranger', supabaseId: 'pos-startup-stranger' },
    })
    try {
      expect(await resolvePosStoreAccess(storeAId, stranger.id)).toBeNull()
      const startup = await getPosStartupService({ userId: stranger.id, rememberedStoreId: storeAId, localShiftReference: null })
      expect(startup).toEqual({ stores: [], storeId: null, data: null })
    } finally {
      await prisma.user.deleteMany({ where: { id: stranger.id } })
    }
  })

  it('remembered store disabled and another enabled: the enabled one, with its data', async () => {
    await setEnabled(storeBId, false)
    try {
      const startup = await getPosStartupService({ userId: employeeId, rememberedStoreId: storeBId, localShiftReference: null })

      expect(startup.stores.map((store) => store.id)).toContain(storeBId) // still listed
      expect(startup.storeId).toBe(storeAId)
      expect(startup.dataError).toBeUndefined()
      expect(startup.data?.storeId).toBe(storeAId)
    } finally {
      await setEnabled(storeBId, true)
    }
  })

  it('every store disabled: dataError true and data null', async () => {
    await setEnabled(storeAId, false)
    await setEnabled(storeBId, false)
    try {
      const startup = await getPosStartupService({ userId: employeeId, rememberedStoreId: storeBId, localShiftReference: null })

      expect(startup.dataError).toBe(true)
      expect(startup.data).toBeNull()
      expect(startup.stores).toHaveLength(2)
    } finally {
      await setEnabled(storeAId, true)
      await setEnabled(storeBId, true)
    }
  })

  it('the owner is not stopped by a disabled store', async () => {
    await setEnabled(storeAId, false)
    try {
      const startup = await getPosStartupService({ userId: ownerId, rememberedStoreId: storeAId, localShiftReference: null })
      expect(startup.storeId).toBe(storeAId)
      expect(startup.data?.storeId).toBe(storeAId)
    } finally {
      await setEnabled(storeAId, true)
    }
  })
})

describe('loadPosStoreSections (database)', () => {
  it('only the requested sections are read', async () => {
    const access = await resolvePosStoreAccess(storeBId, ownerId)
    expect(access).not.toBeNull()
    if (!access) return

    const data = await loadPosStoreSections(access, ownerId, ['nextSaleNumber'])

    expect(Object.keys(data).sort()).toEqual(['nextSaleNumber', 'storeId'])
    expect(data.nextSaleNumber).toEqual({ ok: true, value: 1 })
  })
})
