import { describe, expect, it } from 'bun:test'

import { planOfflineLogout } from '@/features/offline/utils/plan-offline-logout'

describe('planOfflineLogout', () => {
  it('confirms and keeps the queue with pending work', () => {
    expect(planOfflineLogout({ pendingCount: 2, online: true })).toEqual({
      kind: 'confirm',
      keepQueue: true,
    })
  })

  it('logs out directly and deletes saved data without pending work', () => {
    expect(planOfflineLogout({ pendingCount: 0, online: true })).toEqual({
      kind: 'direct',
      keepQueue: false,
    })
  })

  it('confirms offline too when work is pending, keeping the queue', () => {
    expect(planOfflineLogout({ pendingCount: 1, online: false })).toEqual({ kind: 'confirm', keepQueue: true })
  })

  it('uses the local path offline only with a known zero, deleting everything', () => {
    expect(planOfflineLogout({ pendingCount: 0, online: false })).toEqual({
      kind: 'local',
      keepQueue: false,
    })
  })

  it('treats an unknown queue as possibly pending: confirms online and keeps the queue', () => {
    expect(planOfflineLogout({ pendingCount: null, online: true })).toEqual({ kind: 'confirm', keepQueue: true })
  })

  it('confirms offline with an unknown queue and keeps it (never deletes it)', () => {
    expect(planOfflineLogout({ pendingCount: null, online: false })).toEqual({ kind: 'confirm', keepQueue: true })
  })
})
