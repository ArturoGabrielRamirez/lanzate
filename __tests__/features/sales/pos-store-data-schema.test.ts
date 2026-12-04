/**
 * getPosStoreDataSchema / getPosStartupSchema Tests (POS fast load, stage 9a, spec 4.7)
 *
 * - No `sections` and no `branchId`: valid, the four default parts (`.when` sees the default).
 * - `paymentMethods` needs `branchId` (absent, null or empty fails); with it, passes.
 * - `branchId` without the section is accepted (ignored later).
 * - Unknown section keys are rejected. The startup schema does not take `paymentMethods`.
 */

import { describe, expect, it } from 'bun:test'

import { getPosStartupSchema, getPosStoreDataSchema } from '@/features/sales/schemas/pos-startup.schema'

const FOUR = ['branches', 'cashShift', 'checkoutSettings', 'nextSaleNumber'] as never

async function fails(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise
    return null
  } catch (error) {
    return error as Error
  }
}

describe('getPosStoreDataSchema', () => {
  it('without sections and branchId: valid, the four default parts, branchId null', async () => {
    const data = await getPosStoreDataSchema.validate({ storeId: 's1' })
    expect(data.sections).toEqual(FOUR)
    expect(data.branchId).toBeNull()
    expect(data.sections).not.toContain('paymentMethods')
  })

  it('paymentMethods without branchId fails with a branchId error', async () => {
    const error = await fails(getPosStoreDataSchema.validate({ storeId: 's1', sections: ['paymentMethods'] }))
    expect(error).not.toBeNull()
    expect(error?.message).toContain('branchId')
  })

  it('paymentMethods with branchId null fails', async () => {
    const error = await fails(getPosStoreDataSchema.validate({ storeId: 's1', sections: ['paymentMethods'], branchId: null }))
    expect(error?.message).toContain('branchId')
  })

  it('paymentMethods with an empty branchId fails', async () => {
    const error = await fails(getPosStoreDataSchema.validate({ storeId: 's1', sections: ['paymentMethods'], branchId: '' }))
    expect(error).not.toBeNull()
  })

  it('paymentMethods with branchId passes', async () => {
    const data = await getPosStoreDataSchema.validate({ storeId: 's1', sections: ['paymentMethods'], branchId: 'b1' })
    expect(data.sections).toEqual(['paymentMethods'])
    expect(data.branchId).toBe('b1')
  })

  it('paymentMethods together with other parts still needs branchId', async () => {
    const error = await fails(
      getPosStoreDataSchema.validate({ storeId: 's1', sections: ['branches', 'paymentMethods'] }),
    )
    expect(error?.message).toContain('branchId')
  })

  it('branchId without the section is accepted', async () => {
    const data = await getPosStoreDataSchema.validate({ storeId: 's1', sections: ['nextSaleNumber'], branchId: 'b1' })
    expect(data.sections).toEqual(['nextSaleNumber'])
    expect(data.branchId).toBe('b1')
  })

  it('branchId with the default sections is accepted', async () => {
    const data = await getPosStoreDataSchema.validate({ storeId: 's1', branchId: 'b1' })
    expect(data.sections).toEqual(FOUR)
  })

  it('an unknown section key is rejected', async () => {
    expect(await fails(getPosStoreDataSchema.validate({ storeId: 's1', sections: ['orders'] }))).not.toBeNull()
    expect(await fails(getPosStoreDataSchema.validate({ storeId: 's1', sections: ['paymentmethods'], branchId: 'b' }))).not.toBeNull()
  })
})

describe('getPosStartupSchema', () => {
  it('has no sections: the startup cannot ask for paymentMethods', async () => {
    const data = await getPosStartupSchema.validate(
      { rememberedStoreId: null, sections: ['paymentMethods'], branchId: 'b1' },
      { stripUnknown: true },
    )
    expect(data).not.toHaveProperty('sections')
    expect(data).not.toHaveProperty('branchId')
  })
})
