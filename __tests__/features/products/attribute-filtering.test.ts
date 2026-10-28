import { describe, expect, it } from 'bun:test'

import {
  buildAttributeWhereClauses,
  buildVariantAttributeSqlConditions,
  buildVariantAttributeWhere,
} from '@/features/products/utils/build-attribute-where'

const selectedAttributes = [
  { definitionId: 'color-definition', values: ['Rojo', 'Azul'] },
  { definitionId: 'size-definition', values: ['1.5L'] },
]

describe('attribute variant filters', () => {
  it('matches every selected attribute group on the same variant', () => {
    expect(buildAttributeWhereClauses(selectedAttributes)).toEqual([
      {
        variants: {
          some: {
            deletedAt: null,
            AND: [
              {
                attributeValues: {
                  some: {
                    attributeValue: {
                      value: { in: ['Rojo', 'Azul'] },
                      attribute: { definitionId: 'color-definition' },
                    },
                  },
                },
              },
              {
                attributeValues: {
                  some: {
                    attributeValue: {
                      value: { in: ['1.5L'] },
                      attribute: { definitionId: 'size-definition' },
                    },
                  },
                },
              },
            ],
          },
        },
      },
    ])
  })

  it('can exclude a facet group while retaining the other variant constraints', () => {
    expect(buildVariantAttributeWhere(selectedAttributes, 'color-definition')).toEqual({
      AND: [
        {
          attributeValues: {
            some: {
              attributeValue: {
                value: { in: ['1.5L'] },
                attribute: { definitionId: 'size-definition' },
              },
            },
          },
        },
      ],
    })
  })

  it('builds facet SQL predicates correlated to one variant', () => {
    const conditions = buildVariantAttributeSqlConditions(selectedAttributes)

    expect(conditions?.sql).toContain('filter_vav.variant_id = pv.id')
    expect(conditions?.values).toEqual([
      'color-definition',
      'Rojo',
      'Azul',
      'size-definition',
      '1.5L',
    ])
  })

  it('does not create attribute predicates when no values are selected', () => {
    expect(buildAttributeWhereClauses([])).toBeUndefined()
    expect(buildVariantAttributeWhere([])).toBeUndefined()
    expect(buildVariantAttributeSqlConditions([])).toBeUndefined()
  })
})
