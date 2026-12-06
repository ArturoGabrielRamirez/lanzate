/**
 * offline.pos.* and offline.saved.* messages (offline stage 4)
 *
 * Same keys in Spanish and English, no empty text, the same `{placeholders}` on both sides, and the keys the stage's
 * components read exist (a missing key breaks the screen at runtime, not at build time).
 */

import { describe, expect, it } from 'bun:test'

import en from '@/messages/en.json'
import es from '@/messages/es.json'

type Tree = { [key: string]: string | Tree }

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key

    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) }
  }, {})
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)[^}]*\}/g)].map((match) => match[1]).sort()

describe.each(['pos', 'saved'] as const)('offline.%s', (section) => {
  const esFlat = flatten((es.offline as unknown as Tree)[section] as Tree)
  const enFlat = flatten((en.offline as unknown as Tree)[section] as Tree)

  it('has the same keys in es and en', () => {
    expect(Object.keys(enFlat).sort()).toEqual(Object.keys(esFlat).sort())
  })

  it('has no empty text', () => {
    for (const text of [...Object.values(esFlat), ...Object.values(enFlat)]) {
      expect(text.trim().length).toBeGreaterThan(0)
    }
  })

  it('uses the same placeholders in both languages', () => {
    for (const key of Object.keys(esFlat)) {
      expect(placeholders(enFlat[key])).toEqual(placeholders(esFlat[key]))
    }
  })

  it('en is really translated (not a copy of es) for the visible titles', () => {
    for (const key of ['noDataTitle', 'title', 'retry']) {
      if (key in esFlat) expect(enFlat[key]).not.toBe(esFlat[key])
    }
  })
})

describe('keys the components read', () => {
  it.each([
    ['pos', ['noDataTitle', 'noDataDescription', 'retry', 'retryFailed', 'mpNeedsConnection', 'usingSaved']],
    ['saved', ['title', 'updatedAgo', 'refresh']],
  ] as const)('offline.%s has them in both languages', (section, keys) => {
    for (const messages of [es, en]) {
      const flat = flatten((messages.offline as unknown as Tree)[section] as Tree)

      for (const key of keys) {
        expect(flat[key]).toBeTruthy()
      }
    }
  })

  it('the saved text carries the {ago} placeholder', () => {
    expect(es.offline.saved.updatedAgo).toContain('{ago}')
    expect(en.offline.saved.updatedAgo).toContain('{ago}')
  })
})
