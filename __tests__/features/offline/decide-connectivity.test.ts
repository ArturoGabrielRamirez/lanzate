/**
 * decideConnectivity (offline stage 7, spec 4.10)
 *
 * The status from what the browser says (`navigator.onLine`) and what the ping answered: no network is `offline`
 * whatever the ping says; a network with a failed ping is `unreachable`; a network with a good ping is `online`.
 */

import { describe, expect, it } from 'bun:test'

import { decideConnectivity } from '@/features/offline/utils/decide-connectivity'

describe('decideConnectivity', () => {
  it('onLine false -> offline, with a failed ping', () => {
    expect(decideConnectivity({ onLine: false, pingOk: false })).toBe('offline')
  })

  it('onLine false -> offline even when the ping answered (the browser lost the network after it)', () => {
    expect(decideConnectivity({ onLine: false, pingOk: true })).toBe('offline')
  })

  it('onLine true and the ping failed -> unreachable (Wi-Fi with no way out)', () => {
    expect(decideConnectivity({ onLine: true, pingOk: false })).toBe('unreachable')
  })

  it('onLine true and the ping answered -> online', () => {
    expect(decideConnectivity({ onLine: true, pingOk: true })).toBe('online')
  })
})
