/**
 * Task Group 2 — Shortcut Audit and Key Reassignment (3 tests)
 *
 * Validates the KEYBOARD_SHORTCUTS registry for completeness,
 * uniqueness, and correct hint array contents for order detail.
 */

import { describe, it, expect } from 'bun:test'

import { KEYBOARD_SHORTCUTS, orderDetailShortcuts } from '@/features/global/constants/keyboard-shortcuts'
import messages from '@/messages/es.json'

describe('KEYBOARD_SHORTCUTS registry', () => {
  it('every entry has a non-empty descriptionKey and keyCombo', () => {
    for (const entry of KEYBOARD_SHORTCUTS) {
      expect(entry.descriptionKey).toBeTruthy()
      expect(entry.keyCombo).toBeTruthy()
    }
  })

  it('no two active entries share the same keyCombo + category + conditionText (exact duplicates)', () => {
    const active = KEYBOARD_SHORTCUTS.filter((s) => !s.comingSoon)
    const seen = new Set<string>()
    for (const entry of active) {
      const key = `${entry.category}:${entry.keyCombo}:${entry.conditionText ?? ''}`
      expect(seen.has(key), `Duplicate: ${key}`).toBe(false)
      seen.add(key)
    }
  })

  it('orderDetailShortcuts hint array contains P (Pago), E (Enviar), R (Reembolso) entries', () => {
    const keys = orderDetailShortcuts.flatMap((e) => e.keys)
    expect(keys).toContain('P')
    expect(keys).toContain('E')
    expect(keys).toContain('R')
    // Labels are i18n keys under `shortcuts`, not texts
    const labels = orderDetailShortcuts.map((e) => e.label)
    expect(labels).toContain('statusBar.payment')
    expect(labels).toContain('statusBar.dispatch')
    expect(labels).toContain('statusBar.refund')
  })

  it('every label of orderDetailShortcuts exists in the Spanish messages', () => {
    const statusBar = messages.shortcuts.statusBar as Record<string, string>
    for (const entry of orderDetailShortcuts) {
      const key = entry.label.replace('statusBar.', '')
      expect(statusBar[key]).toBeTruthy()
    }
  })
})
