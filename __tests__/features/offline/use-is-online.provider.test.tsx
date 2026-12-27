/**
 * useIsOnline delegates to useConnectivity (offline stage 7, spec 4.10)
 *
 * One source of the state: inside `ConnectivityProvider` the answer is the provider's `isOnline` (`status === 'online'`),
 * so `unreachable` (network but the ping did not answer) is NOT online even when `navigator.onLine` is true.
 * Without the provider it is `navigator.onLine` (covered by `use-is-online.test.tsx`).
 */

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'

import { ConnectivityHarness, setHarnessConnectivity } from '@/__tests__/helpers/connectivity-harness'
import { useConnectivity } from '@/features/offline/hooks/use-connectivity'
import { useIsOnline } from '@/features/offline/hooks/use-is-online'

function Probe() {
  const online = useIsOnline()
  const connectivity = useConnectivity()

  return <span data-testid="probe">{`${String(online)}|${String(connectivity.isOnline)}`}</span>
}

const text = () => document.querySelector('[data-testid="probe"]')?.textContent

afterEach(() => {
  cleanup()
})

describe('useIsOnline inside ConnectivityProvider', () => {
  it('follows the provider: online -> true', () => {
    render(
      <ConnectivityHarness initial="online">
        <Probe />
      </ConnectivityHarness>
    )

    expect(text()).toBe('true|true')
  })

  it.each(['offline', 'unreachable'] as const)('%s -> false, and always equal to useConnectivity().isOnline', (status) => {
    render(
      <ConnectivityHarness initial="online">
        <Probe />
      </ConnectivityHarness>
    )

    setHarnessConnectivity(status)

    expect(text()).toBe('false|false')
  })

  it('unreachable is false even though the browser says it has a network (navigator.onLine is true in the test)', () => {
    expect(navigator.onLine).toBe(true)
    render(
      <ConnectivityHarness initial="unreachable">
        <Probe />
      </ConnectivityHarness>
    )

    expect(text()).toBe('false|false')
  })
})
