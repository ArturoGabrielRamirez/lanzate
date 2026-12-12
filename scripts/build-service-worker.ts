/**
 * Builds `public/sw.js` after `next build`: reads `.next/BUILD_ID` and `.next/static`, makes the precache list
 * (`buildPrecacheManifest`) and bundles `features/offline/sw/service-worker.ts` with both values injected.
 * Run it with `bun scripts/build-service-worker.ts` (`bun run build` does it; `bun run build:sw` runs it alone).
 */
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { buildPrecacheManifest, type PrecacheFile } from '@/features/offline/utils/build-precache-manifest'

const root = path.resolve(import.meta.dir, '..')
const staticDir = path.join(root, '.next', 'static')

async function listStaticFiles(dir: string, base = ''): Promise<PrecacheFile[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const files: PrecacheFile[] = []

  for (const entry of entries) {
    const relative = base ? `${base}/${entry.name}` : entry.name

    if (entry.isDirectory()) {
      files.push(...(await listStaticFiles(path.join(dir, entry.name), relative)))
    } else {
      files.push({ path: relative, size: (await stat(path.join(dir, entry.name))).size })
    }
  }

  return files
}

async function main(): Promise<void> {
  const buildId = (await readFile(path.join(root, '.next', 'BUILD_ID'), 'utf8')).trim()
  const manifest = buildPrecacheManifest(await listStaticFiles(staticDir))

  const result = await Bun.build({
    entrypoints: [path.join(root, 'features', 'offline', 'sw', 'service-worker.ts')],
    target: 'browser',
    minify: true,
    define: {
      __BUILD_ID__: JSON.stringify(buildId),
      __PRECACHE_MANIFEST__: JSON.stringify(manifest),
    },
  })

  if (!result.success || result.outputs.length !== 1) {
    for (const log of result.logs) {
      console.error(log)
    }

    throw new Error('Service worker build failed')
  }

  const code = await result.outputs[0].text()

  const target = path.join(root, 'public', 'sw.js')

  await writeFile(target, code)

  // Safety net: a build that ends without the file must fail, or the deploy would look fine with no offline.
  const written = await stat(target).catch(() => null)

  if (!written || written.size === 0 || !(await readFile(target, 'utf8')).includes(buildId)) {
    throw new Error('public/sw.js is missing or does not carry this build id')
  }

  console.log(`[sw] public/sw.js written: build ${buildId}, ${manifest.length} files to precache`)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
