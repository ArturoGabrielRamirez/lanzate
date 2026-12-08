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

  it('uses the local logout path offline', () => {
    expect(planOfflineLogout({ pendingCount: 1, online: false })).toEqual({
      kind: 'local',
      keepQueue: true,
    })
  })

  it('deletes everything offline when there are no pending items', () => {
    expect(planOfflineLogout({ pendingCount: 0, online: false })).toEqual({
      kind: 'local',
      keepQueue: false,
    })
  })

  it('treats an unknown queue as possibly pending: confirms online and keeps the queue', () => {
    expect(planOfflineLogout({ pendingCount: null, online: true })).toEqual({ kind: 'confirm', keepQueue: true })
  })

  it('keeps the queue on the local path when the queue is unknown (never deletes it)', () => {
    expect(planOfflineLogout({ pendingCount: null, online: false })).toEqual({ kind: 'local', keepQueue: true })
  })
})
