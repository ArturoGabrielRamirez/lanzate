/**
 * i18n Key Parity Integration Test
 *
 * Runs scripts/i18n-check.ts as a subprocess and verifies that
 * messages/es.json and messages/en.json are in sync after the
 * Track 2 voseo corrections applied in Group 4.
 *
 * This is an integration test: it invokes the actual script against
 * the real messages files in the repo, giving confidence that:
 *   1. The voseo edits to es.json did not introduce new keys or
 *      remove existing ones without a matching update to en.json.
 *   2. The accent characters added (é, á, etc.) did not cause
 *      mojibake detection false-positives in the key-parity check.
 */

import path from 'node:path'

import { describe, it, expect } from 'bun:test'

// __tests__/scripts/ is 2 levels deep from the repo root
const REPO_ROOT = path.resolve(import.meta.dir, '../..')
const SCRIPT_PATH = path.join(REPO_ROOT, 'scripts', 'i18n-check.ts')

describe('i18n-check integration — post voseo corrections', () => {
  it('exits with code 0 and reports OK when es.json and en.json are in parity', () => {
    const result = Bun.spawnSync(['bun', 'run', SCRIPT_PATH], {
      cwd: REPO_ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    })

    const stdout = new TextDecoder().decode(result.stdout)
    const stderr = new TextDecoder().decode(result.stderr)

    expect(result.exitCode).toBe(0)
    expect(stdout).toContain('[i18n:check] OK')
    expect(stderr).toBe('')
  })

  it('does not flag mojibake in voseo accent characters (é, á, ó, ú, etc.)', () => {
    // The voseo corrections add accented imperatives: tenés, podés, hacé, etc.
    // These are valid UTF-8 and must NOT trigger mojibake detection.
    const result = Bun.spawnSync(['bun', 'run', SCRIPT_PATH], {
      cwd: REPO_ROOT,
      stdout: 'pipe',
      stderr: 'pipe',
    })

    const stderr = new TextDecoder().decode(result.stderr)

    // If mojibake were detected, stderr would contain '[i18n:check] Possible mojibake'
    expect(stderr).not.toContain('mojibake')
  })
})
