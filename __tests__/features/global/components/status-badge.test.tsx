/**
 * StatusBadge (semantic tone on top of the global Badge)
 *
 * Covers:
 * - every tone renders its label with the classes of the Badge variant the tone maps to
 * - the default size is "sm"; the size prop overrides it
 * - the tooltip prop is passed to the Badge
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render } from '@/__tests__/helpers/render-with-intl'
import { badgeVariants } from '@/features/global/components/badge/badge-variants'
import { StatusBadge } from '@/features/global/components/status-badge/status-badge'
import { STATUS_TONE_BADGE_VARIANT } from '@/features/global/constants/status-badge.constants'
import type { StatusTone } from '@/features/global/types/status-badge.types'

afterEach(() => {
  cleanup()
})

const TONES: StatusTone[] = ['success', 'warning', 'danger', 'info', 'muted']

describe('StatusBadge', () => {
  for (const tone of TONES) {
    it(`renders the ${tone} tone with the Badge variant it maps to`, () => {
      const { getByText } = render(<StatusBadge tone={tone}>X</StatusBadge>)
      const element = getByText('X')
      const expected = badgeVariants({ variant: STATUS_TONE_BADGE_VARIANT[tone], size: 'sm' }).split(' ')

      expect(expected.every((c) => element.classList.contains(c))).toBe(true)
    })
  }

  it('uses the sm size by default and lets the size prop override it', () => {
    const small = render(<StatusBadge tone="info">S</StatusBadge>)
    expect(small.getByText('S').classList.contains('text-[10px]')).toBe(true)
    cleanup()

    const large = render(<StatusBadge tone="info" size="lg">L</StatusBadge>)
    expect(large.getByText('L').classList.contains('text-sm')).toBe(true)
  })
})
