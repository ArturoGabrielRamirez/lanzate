import { useEffect } from 'react'

// Real USB scanners: < 10 ms/char. Bluetooth: up to 50 ms/char. Software emulators: up to 150 ms/char.
// 150 ms separates all scanner types from human typing (typically > 200 ms/char).
const INTER_CHAR_THRESHOLD_MS = 150
const MIN_BARCODE_LENGTH = 3
// Must be > INTER_CHAR_THRESHOLD_MS so we confirm scan mode before deciding to release.
const SINGLE_KEY_RELEASE_MS = 200
// After last char in scan mode, wait this long before auto-completing (handles scanners without Enter suffix).
const SCAN_COMPLETE_MS = 350
// Brief gap after a scan completes — just enough to ignore stray trailing chars from the scanner.
// Keep very short: 350ms silence already guarantees all scan chars are done before completeScan fires.
const POST_SCAN_COOLDOWN_MS = 50

const replayedKeys = new WeakSet<KeyboardEvent>()

export function usePhysicalBarcodeScanner(
  onScan: (code: string) => void,
  enabled = true,
) {
  useEffect(() => {
    if (!enabled) return

    let buffer = ''
    let lastCharTime = 0
    let isScanMode = false
    let pendingEvent: KeyboardEvent | null = null
    let releaseTimer: ReturnType<typeof setTimeout> | null = null
    let completeTimer: ReturnType<typeof setTimeout> | null = null
    let cooldownUntil = 0

    const clearTimers = () => {
      if (releaseTimer) { clearTimeout(releaseTimer); releaseTimer = null }
      if (completeTimer) { clearTimeout(completeTimer); completeTimer = null }
    }

    const resetBuffer = () => {
      clearTimers()
      buffer = ''
      lastCharTime = 0
      isScanMode = false
      pendingEvent = null
    }

    const completeScan = () => {
      const code = buffer
      resetBuffer()
      if (code.length >= MIN_BARCODE_LENGTH) {
        cooldownUntil = Date.now() + POST_SCAN_COOLDOWN_MS
        onScan(code)
      }
    }

    const armCompleteTimer = () => {
      if (completeTimer) clearTimeout(completeTimer)
      completeTimer = setTimeout(completeScan, SCAN_COMPLETE_MS)
    }

    const releasePending = () => {
      const ev = pendingEvent
      resetBuffer()
      if (!ev) return
      const replay = new KeyboardEvent('keydown', {
        key: ev.key,
        code: ev.code,
        bubbles: true,
        cancelable: true,
        shiftKey: ev.shiftKey,
        ctrlKey: ev.ctrlKey,
        altKey: ev.altKey,
        metaKey: ev.metaKey,
      })
      replayedKeys.add(replay)
      document.dispatchEvent(replay)
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      // Pass replayed single-key events straight through to useHotkeys
      if (replayedKeys.has(e)) {
        replayedKeys.delete(e)
        return
      }

      // Key-repeat events (held key) can't come from a scanner
      if (e.repeat) return

      // Discard chars arriving during post-scan cooldown to prevent back-to-back scans from merging
      if (Date.now() < cooldownUntil) {
        e.preventDefault()
        e.stopPropagation()
        return
      }

      // Ignore events from real text inputs, but allow our dedicated hidden scan input
      const target = e.target as HTMLElement
      const isScanInput = target.hasAttribute('data-scan-input')
      if (!isScanInput && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        if (isScanMode) { e.preventDefault(); e.stopPropagation() }
        return
      }

      if (e.key === 'Enter') {
        if (isScanMode && buffer.length >= MIN_BARCODE_LENGTH) {
          e.preventDefault()
          e.stopPropagation()
          completeScan()
        } else {
          releasePending()
        }
        return
      }

      if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) {
        if (buffer.length > 0 && !isScanMode) releasePending()
        return
      }

      const now = Date.now()
      const timeSinceLast = lastCharTime ? now - lastCharTime : Infinity

      if (buffer.length > 0 && timeSinceLast > INTER_CHAR_THRESHOLD_MS) {
        // Gap too large — previous sequence was too slow; release its pending char and restart
        releasePending()
      }

      // Suppress this char speculatively before useHotkeys can see it
      e.preventDefault()
      e.stopPropagation()

      const isFirstChar = buffer.length === 0
      buffer += e.key
      lastCharTime = now

      if (isFirstChar) {
        pendingEvent = e
        clearTimers()
        releaseTimer = setTimeout(releasePending, SINGLE_KEY_RELEASE_MS)
      } else if (!isScanMode && timeSinceLast < INTER_CHAR_THRESHOLD_MS) {
        // Second char arrived fast — confirmed scanner
        isScanMode = true
        pendingEvent = null
        clearTimers()
        armCompleteTimer()
      } else if (isScanMode) {
        // Each new char resets the silence timer
        armCompleteTimer()
      }
    }

    document.addEventListener('keydown', handleKeyDown, { capture: true })
    return () => {
      document.removeEventListener('keydown', handleKeyDown, { capture: true })
      clearTimers()
    }
  }, [onScan, enabled])
}
